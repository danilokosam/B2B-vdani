import type { Actor } from "@/shared/kernel/actor";
import { businessRuleError, conflictError, type AppError } from "@/shared/kernel/errors";
import type { LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import { err, ok, type Result } from "@/shared/kernel/result";
import { formatDeliveryNoteNumber, type DeliveryNoteLine, type NewDeliveryNoteLine } from "../../domain/delivery-note";
import type {
  CompanyDocumentSource,
  DeliveryDayOrder,
  DeliveryNote,
  DeliveryNoteDocument,
  DeliveryNoteRenderer,
  DeliveryNoteRepository,
  DeliveryOrder,
  DeliveryOrderSource,
  DocumentSupplier,
  FileStorage,
  IssueRequest,
  Route,
  RouteData,
  RouteRef,
  RouteRepository,
} from "../ports";

/** Valid RFC 4122 v4 ids; the (hex) prefix keeps families apart. */
export const fakeUuid = (prefix: string, n: number) => `00000000-0000-4${prefix.slice(0, 3)}-8000-${String(n).padStart(12, "0")}`;

export class FakeDeliveryOrders implements DeliveryOrderSource {
  readonly orders = new Map<string, DeliveryOrder>();
  async findOrder(_actor: Actor, orderId: string): Promise<DeliveryOrder | null> {
    return this.orders.get(orderId) ?? null;
  }
  async listForDate(_actor: Actor, date: LocalDate): Promise<readonly DeliveryDayOrder[]> {
    return [...this.orders.values()]
      .filter((o) => o.requestedDeliveryDate.equals(date) && o.status !== "CANCELLED")
      .map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        customerId: o.customerId,
        customerBusinessName: o.customerBusinessName,
        deliveryAddress: o.deliveryAddress,
        itemCount: o.items.length,
        total: Money.fromCents(1100),
      }));
  }
}

export class FakeCompanyDocuments implements CompanyDocumentSource {
  supplier: Result<DocumentSupplier, AppError> = ok({
    legalName: "Embutidos Antioquia S.L.",
    commercialName: "Antioquia",
    taxId: "B12345674",
    fiscalAddress: { line: "Polígono Sur 4", postalCode: "28914", city: "Leganés", province: "Madrid" },
    phone: null,
    email: null,
    logoStorageKey: "company/logo-1",
    mercantileRegistry: null,
    sanitaryRegistryNumber: "10.012345/M",
    legalText: null,
  });
  defaultValued = false;
  async documentSettings() {
    return { supplier: this.supplier, defaultValued: this.defaultValued };
  }
  makeIncomplete() {
    this.supplier = err(businessRuleError("COMPANY_DATA_INCOMPLETE", "Missing", { missing: "taxId" }));
  }
}

export class FakeRouteRepository implements RouteRepository {
  readonly routes = new Map<string, Route>();
  readonly assignments = new Map<string, string>();
  private sequence = 0;

  async list(): Promise<readonly Route[]> {
    return [...this.routes.values()].map((r) => this.withCount(r));
  }
  async findById(_actor: Actor, routeId: string): Promise<Route | null> {
    const route = this.routes.get(routeId);
    return route ? this.withCount(route) : null;
  }
  async create(_actor: Actor, data: RouteData): Promise<Result<{ routeId: string }, AppError>> {
    if (this.nameTaken(data.name, null)) return err(conflictError("ROUTE_NAME_EXISTS", "Name in use"));
    const id = fakeUuid("0d00", ++this.sequence);
    this.routes.set(id, { id, ...data, customerCount: 0 });
    return ok({ routeId: id });
  }
  async save(_actor: Actor, routeId: string, data: RouteData): Promise<Result<void, AppError>> {
    if (this.nameTaken(data.name, routeId)) return err(conflictError("ROUTE_NAME_EXISTS", "Name in use"));
    const route = this.routes.get(routeId);
    if (route) this.routes.set(routeId, { ...route, ...data });
    return ok(undefined);
  }
  async routeOfCustomer(_actor: Actor, customerId: string): Promise<RouteRef | null> {
    const route = this.routes.get(this.assignments.get(customerId) ?? "");
    return route ? { id: route.id, name: route.name } : null;
  }
  async assignCustomer(_actor: Actor, customerId: string, routeId: string | null): Promise<void> {
    if (routeId) this.assignments.set(customerId, routeId);
    else this.assignments.delete(customerId);
  }
  async customerIdsOfRoute(_actor: Actor, routeId: string): Promise<readonly string[] | null> {
    if (!this.routes.has(routeId)) return null;
    return [...this.assignments].filter(([, r]) => r === routeId).map(([c]) => c);
  }
  async routesOfCustomers(actor: Actor, customerIds: readonly string[]): Promise<ReadonlyMap<string, RouteRef>> {
    const found = new Map<string, RouteRef>();
    for (const id of customerIds) {
      const route = await this.routeOfCustomer(actor, id);
      if (route) found.set(id, route);
    }
    return found;
  }
  private withCount(route: Route): Route {
    return { ...route, customerCount: [...this.assignments.values()].filter((r) => r === route.id).length };
  }
  private nameTaken(name: string, exceptId: string | null) {
    return [...this.routes.values()].some((r) => r.id !== exceptId && r.name.toLowerCase() === name.toLowerCase());
  }
}

export class FakeDeliveryNoteRepository implements DeliveryNoteRepository {
  readonly notes = new Map<string, DeliveryNote>();
  private sequence = 0;
  private numbers = 0;

  async findById(_actor: Actor, noteId: string): Promise<DeliveryNote | null> {
    return this.notes.get(noteId) ?? null;
  }
  async listForOrder(_actor: Actor, orderId: string): Promise<readonly DeliveryNote[]> {
    return [...this.notes.values()].filter((n) => n.orderId === orderId).reverse();
  }
  async createDraft(
    _actor: Actor,
    draft: { orderId: string; createdByUserId: string; lines: readonly NewDeliveryNoteLine[] },
  ): Promise<Result<{ noteId: string }, AppError>> {
    if ([...this.notes.values()].some((n) => n.orderId === draft.orderId && n.status !== "VOIDED")) {
      return err(conflictError("DELIVERY_NOTE_EXISTS", "The order already has a delivery note"));
    }
    const id = fakeUuid("0a10", ++this.sequence);
    this.notes.set(id, {
      id,
      orderId: draft.orderId,
      status: "DRAFT",
      number: null,
      valued: null,
      issuedAt: null,
      observations: null,
      snapshot: null,
      voidedAt: null,
      voidedReason: null,
      createdAt: new Date(),
      lines: draft.lines.map((line, i): DeliveryNoteLine => ({ ...line, id: fakeUuid("0b10", this.sequence * 100 + i + 1) })),
    });
    return ok({ noteId: id });
  }
  async saveDraft(_actor: Actor, noteId: string, draft: { observations: string | null; lines: readonly DeliveryNoteLine[] }): Promise<Result<void, AppError>> {
    const note = this.notes.get(noteId);
    if (!note || note.status !== "DRAFT") return err(conflictError("DELIVERY_NOTE_NOT_DRAFT", "Not a draft"));
    this.notes.set(noteId, { ...note, observations: draft.observations, lines: draft.lines });
    return ok(undefined);
  }
  async deleteDraft(_actor: Actor, noteId: string): Promise<Result<void, AppError>> {
    const note = this.notes.get(noteId);
    if (!note || note.status !== "DRAFT") return err(conflictError("DELIVERY_NOTE_NOT_DRAFT", "Not a draft"));
    this.notes.delete(noteId);
    return ok(undefined);
  }
  async issue(_actor: Actor, request: IssueRequest): Promise<Result<{ number: string }, AppError>> {
    const note = this.notes.get(request.noteId);
    if (!note || note.status !== "DRAFT") return err(conflictError("DELIVERY_NOTE_NOT_DRAFT", "Not a draft"));
    const number = formatDeliveryNoteNumber(request.year, ++this.numbers);
    this.notes.set(request.noteId, { ...note, status: "ISSUED", number, valued: request.valued, issuedAt: request.issuedAt, snapshot: request.snapshot });
    return ok({ number });
  }
  async void(_actor: Actor, request: { noteId: string; reason: string; at: Date }): Promise<Result<void, AppError>> {
    const note = this.notes.get(request.noteId);
    if (!note || note.status !== "ISSUED") return err(conflictError("DELIVERY_NOTE_NOT_ISSUED", "Not issued"));
    this.notes.set(request.noteId, { ...note, status: "VOIDED", voidedAt: request.at, voidedReason: request.reason });
    return ok(undefined);
  }
}

export class FakeRenderer implements DeliveryNoteRenderer {
  readonly rendered: DeliveryNoteDocument[] = [];
  async render(document: DeliveryNoteDocument): Promise<Uint8Array> {
    this.rendered.push(document);
    return Uint8Array.from([0x25, 0x50, 0x44, 0x46]);
  }
}

export class FakeFileStorage implements FileStorage {
  readonly objects = new Map<string, { bytes: Uint8Array; contentType: string }>();
  async get(key: string): Promise<{ bytes: Uint8Array; contentType: string } | null> {
    return this.objects.get(key) ?? null;
  }
}
