import { requireAdmin, type Session } from "@/modules/identity";
import type { Actor } from "@/shared/kernel/actor";
import type { Clock } from "@/shared/kernel/clock";
import { businessRuleError, notFoundError, type AppError } from "@/shared/kernel/errors";
import { zonedNow } from "@/shared/kernel/local-date";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { canHaveDeliveryNote, checkDraft, checkVoidable, draftLinesFrom, recordDelivery, type DeliveryNoteLine } from "../domain/delivery-note";
import { issueSchema, observationsSchema, voidSchema } from "./inputs";
import type {
  CompanyDocumentSource,
  DeliveryNote,
  DeliveryNoteRenderer,
  DeliveryNoteRepository,
  DeliveryOrder,
  DeliveryOrderSource,
  FileStorage,
  RouteRepository,
} from "./ports";
import { fieldErrors, isUuid } from "./shared";

interface NoteDeps {
  readonly orders: DeliveryOrderSource;
  readonly company: CompanyDocumentSource;
  readonly routes: RouteRepository;
  readonly notes: DeliveryNoteRepository;
  readonly renderer: DeliveryNoteRenderer;
  readonly storage: FileStorage;
  readonly clock: Clock;
  readonly timeZone: string;
}

const orderNotFound = () => err(notFoundError("ORDER_NOT_FOUND", "Order not found"));
const noteNotFound = () => err(notFoundError("DELIVERY_NOTE_NOT_FOUND", "Delivery note not found"));
const orderNotReady = () =>
  err(businessRuleError("ORDER_NOT_READY_FOR_DELIVERY_NOTE", "Delivery notes start once the order is being prepared"));

async function findNote(deps: Pick<NoteDeps, "notes">, actor: Actor, noteId: string): Promise<DeliveryNote | null> {
  return isUuid(noteId) ? deps.notes.findById(actor, noteId) : null;
}

export interface OrderDeliveryNotes {
  readonly orderStatus: string;
  /** No draft or issued note yet, and the order is in preparation or later. */
  readonly canCreate: boolean;
  readonly defaultValued: boolean;
  /** Company data required on delivery notes is filled in. */
  readonly companyComplete: boolean;
  /** Newest first, voided included. */
  readonly notes: readonly DeliveryNote[];
}

export function makeGetOrderDeliveryNotes(deps: NoteDeps) {
  return async (session: Session | null, orderId: string): Promise<Result<OrderDeliveryNotes, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const order = isUuid(orderId) ? await deps.orders.findOrder(admin.value, orderId) : null;
    if (!order) return orderNotFound();
    const [notes, company] = await Promise.all([deps.notes.listForOrder(admin.value, orderId), deps.company.documentSettings(admin.value)]);
    return ok({
      orderStatus: order.status,
      canCreate: canHaveDeliveryNote(order.status) && notes.every((note) => note.status === "VOIDED"),
      defaultValued: company.defaultValued,
      companyComplete: company.supplier.ok,
      notes,
    });
  };
}

export interface DeliveryNoteView {
  readonly note: DeliveryNote;
  readonly orderNumber: string;
  readonly orderStatus: string;
  readonly customerBusinessName: string;
  readonly defaultValued: boolean;
  readonly companyComplete: boolean;
}

export function makeGetDeliveryNote(deps: NoteDeps) {
  return async (session: Session | null, noteId: string): Promise<Result<DeliveryNoteView, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const note = await findNote(deps, admin.value, noteId);
    if (!note) return noteNotFound();
    const [order, company] = await Promise.all([deps.orders.findOrder(admin.value, note.orderId), deps.company.documentSettings(admin.value)]);
    if (!order) return orderNotFound();
    return ok({
      note,
      orderNumber: order.orderNumber,
      orderStatus: order.status,
      customerBusinessName: order.customerBusinessName,
      defaultValued: company.defaultValued,
      companyComplete: company.supplier.ok,
    });
  };
}

/** A draft copies the order lines; the delivered quantity starts at the requested one. */
export function makeCreateDeliveryNoteDraft(deps: NoteDeps) {
  return async (session: Session | null, orderId: string): Promise<Result<{ noteId: string }, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const order = isUuid(orderId) ? await deps.orders.findOrder(admin.value, orderId) : null;
    if (!order) return orderNotFound();
    if (!canHaveDeliveryNote(order.status)) return orderNotReady();
    const lines = draftLinesFrom(order.items.map((item) => ({ ...item, orderItemId: item.id })));
    return deps.notes.createDraft(admin.value, { orderId, createdByUserId: admin.value.userId, lines });
  };
}

const textField = (input: Record<string, unknown>, name: string): string => {
  const value = input[name];
  return typeof value === "string" ? value : "";
};

/**
 * Saves delivered quantities, actual weights and observations. Fields are
 * named `delivered.<lineId>` and `actualWeight.<lineId>`; every invalid line is
 * reported and nothing is saved.
 */
export function makeSaveDeliveryNoteDraft(deps: NoteDeps) {
  return async (session: Session | null, noteId: string, input: unknown): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const note = await findNote(deps, admin.value, noteId);
    if (!note) return noteNotFound();
    const editable = checkDraft(note);
    if (!editable.ok) return editable;

    const fields = typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
    const observations = parseInput(observationsSchema, fields.observations);
    const errors: Record<string, AppError> = {};
    if (!observations.ok) errors.observations = { ...observations.error, code: "TOO_LONG" };
    const lines: DeliveryNoteLine[] = [];
    for (const line of note.lines) {
      const delivered = `delivered.${line.id}`;
      const weight = `actualWeight.${line.id}`;
      // A line missing from the form keeps its current values.
      const recorded =
        delivered in fields
          ? recordDelivery(line, { delivered: textField(fields, delivered), actualWeight: textField(fields, weight) })
          : ok(line);
      if (recorded.ok) {
        lines.push(recorded.value);
        continue;
      }
      const onWeight = recorded.error.code === "ACTUAL_WEIGHT_NOT_ALLOWED" || recorded.error.code === "INVALID_ACTUAL_WEIGHT";
      errors[onWeight ? weight : delivered] = recorded.error;
    }
    if (Object.keys(errors).length > 0 || !observations.ok) return fieldErrors(errors);
    return deps.notes.saveDraft(admin.value, note.id, { observations: observations.value, lines });
  };
}

export function makeDiscardDeliveryNoteDraft(deps: NoteDeps) {
  return async (session: Session | null, noteId: string): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const note = await findNote(deps, admin.value, noteId);
    if (!note) return noteNotFound();
    const editable = checkDraft(note);
    if (!editable.ok) return editable;
    return deps.notes.deleteDraft(admin.value, note.id);
  };
}

/**
 * Freezes the note (ADR-0019 §6): number in the business year, supplier,
 * customer, address, order and route as they are now.
 */
export function makeIssueDeliveryNote(deps: NoteDeps) {
  return async (session: Session | null, noteId: string, input: unknown): Promise<Result<{ number: string }, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const parsed = parseInput(issueSchema, input);
    if (!parsed.ok) return parsed;
    const note = await findNote(deps, admin.value, noteId);
    if (!note) return noteNotFound();
    const editable = checkDraft(note);
    if (!editable.ok) return editable;
    const order: DeliveryOrder | null = await deps.orders.findOrder(admin.value, note.orderId);
    if (!order) return orderNotFound();
    if (!canHaveDeliveryNote(order.status)) return orderNotReady();
    const [company, route] = await Promise.all([deps.company.documentSettings(admin.value), deps.routes.routeOfCustomer(admin.value, order.customerId)]);
    if (!company.supplier.ok) return company.supplier;

    const now = deps.clock.now();
    return deps.notes.issue(admin.value, {
      noteId: note.id,
      year: zonedNow(now, deps.timeZone).date.year,
      valued: parsed.value.valued === "VALUED",
      issuedAt: now,
      issuedByUserId: admin.value.userId,
      snapshot: {
        supplier: company.supplier.value,
        customer: { businessName: order.customerBusinessName, taxId: order.customerTaxId },
        deliveryAddress: order.deliveryAddress,
        orderNumber: order.orderNumber,
        orderPlacedAt: order.placedAt.toISOString(),
        deliveryDate: order.requestedDeliveryDate.toString(),
        routeName: route?.name ?? null,
      },
    });
  };
}

/** Corrections are explicit: void with a reason, then issue a new note. */
export function makeVoidDeliveryNote(deps: NoteDeps) {
  return async (session: Session | null, noteId: string, input: unknown): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const parsed = parseInput(voidSchema, input ?? {});
    if (!parsed.ok) return parsed;
    const note = await findNote(deps, admin.value, noteId);
    if (!note) return noteNotFound();
    const voidable = checkVoidable(note, parsed.value.reason);
    if (!voidable.ok) return voidable;
    return deps.notes.void(admin.value, { noteId: note.id, reason: parsed.value.reason ?? "", at: deps.clock.now(), userId: admin.value.userId });
  };
}

/** Renders the PDF from the immutable note only (ADR-0012); drafts have no PDF. */
export function makeRenderDeliveryNotePdf(deps: NoteDeps) {
  return async (session: Session | null, noteId: string): Promise<Result<{ bytes: Uint8Array; fileName: string }, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const note = await findNote(deps, admin.value, noteId);
    if (!note) return noteNotFound();
    if (note.status === "DRAFT" || !note.number || !note.issuedAt || !note.snapshot || note.valued === null) {
      return err(businessRuleError("DELIVERY_NOTE_NOT_ISSUED", "Only issued delivery notes have a PDF"));
    }
    const logoKey = note.snapshot.supplier.logoStorageKey;
    const logo = logoKey ? await deps.storage.get(logoKey) : null;
    const bytes = await deps.renderer.render({
      number: note.number,
      issuedAt: note.issuedAt,
      valued: note.valued,
      voided: note.status === "VOIDED" && note.voidedAt ? { at: note.voidedAt, reason: note.voidedReason ?? "" } : null,
      observations: note.observations,
      snapshot: note.snapshot,
      lines: note.lines,
      logo,
    });
    return ok({ bytes, fileName: `${note.number}.pdf` });
  };
}
