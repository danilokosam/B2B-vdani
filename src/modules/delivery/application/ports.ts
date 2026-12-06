import type { Actor } from "@/shared/kernel/actor";
import type { AppError } from "@/shared/kernel/errors";
import type { LocalDate } from "@/shared/kernel/local-date";
import type { Money } from "@/shared/kernel/money";
import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import type { Result } from "@/shared/kernel/result";
import type { DeliveryNoteLine, DeliveryNoteStatus, NewDeliveryNoteLine } from "../domain/delivery-note";

// ---------------------------------------------------------------------------
// Ports implemented by other modules (wired in the composition root)
// ---------------------------------------------------------------------------

export interface DeliveryAddress {
  readonly addressLine: string;
  readonly city: string;
  readonly postalCode: string;
  readonly province: string;
  readonly instructions: string | null;
}

export interface DeliveryOrderItem {
  readonly id: string;
  readonly productName: string;
  readonly sku: string;
  readonly formatName: string;
  readonly unit: MeasurementUnit;
  readonly decimals: number;
  readonly nominalWeightMilli: number | null;
  readonly quantityMilli: number;
  readonly unitPrice: Money;
  readonly vatRateBp: number;
}

/** An order as the delivery module needs it (its snapshot data). */
export interface DeliveryOrder {
  readonly id: string;
  readonly orderNumber: string;
  readonly status: string;
  readonly customerId: string;
  readonly customerBusinessName: string;
  readonly customerTaxId: string;
  readonly deliveryAddress: DeliveryAddress;
  readonly placedAt: Date;
  readonly requestedDeliveryDate: LocalDate;
  readonly items: readonly DeliveryOrderItem[];
}

export interface DeliveryDayOrder {
  readonly id: string;
  readonly orderNumber: string;
  readonly status: string;
  readonly customerId: string;
  readonly customerBusinessName: string;
  readonly deliveryAddress: DeliveryAddress;
  readonly itemCount: number;
  readonly total: Money;
}

/** Orders: single orders and the orders of a delivery day. */
export interface DeliveryOrderSource {
  findOrder(actor: Actor, orderId: string): Promise<DeliveryOrder | null>;
  listForDate(actor: Actor, date: LocalDate): Promise<readonly DeliveryDayOrder[]>;
}

/** The supplier block printed on delivery notes (ADR-0019 §5). */
export interface DocumentSupplier {
  readonly legalName: string;
  readonly commercialName: string | null;
  readonly taxId: string;
  readonly fiscalAddress: { readonly line: string; readonly postalCode: string; readonly city: string; readonly province: string };
  readonly phone: string | null;
  readonly email: string | null;
  readonly logoStorageKey: string | null;
  readonly mercantileRegistry: string | null;
  readonly sanitaryRegistryNumber: string | null;
  readonly legalText: string | null;
}

/** Company: supplier data (or `COMPANY_DATA_INCOMPLETE`) and the default valued choice. */
export interface CompanyDocumentSource {
  documentSettings(actor: Actor): Promise<{ readonly supplier: Result<DocumentSupplier, AppError>; readonly defaultValued: boolean }>;
}

/** Private object storage (logos referenced by issued notes). */
export interface FileStorage {
  get(key: string): Promise<{ bytes: Uint8Array; contentType: string } | null>;
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

export interface RouteRef {
  readonly id: string;
  readonly name: string;
}

export interface Route extends RouteRef {
  readonly description: string | null;
  readonly isActive: boolean;
  readonly customerCount: number;
}

export interface RouteData {
  readonly name: string;
  readonly description: string | null;
  readonly isActive: boolean;
}

export interface RouteRepository {
  /** All routes, active first, by name. */
  list(actor: Actor): Promise<readonly Route[]>;
  findById(actor: Actor, routeId: string): Promise<Route | null>;
  /** Fails with `ROUTE_NAME_EXISTS` (names are unique, case-insensitive). */
  create(actor: Actor, data: RouteData): Promise<Result<{ routeId: string }, AppError>>;
  save(actor: Actor, routeId: string, data: RouteData): Promise<Result<void, AppError>>;
  routeOfCustomer(actor: Actor, customerId: string): Promise<RouteRef | null>;
  /** Null removes the customer from any route. */
  assignCustomer(actor: Actor, customerId: string, routeId: string | null): Promise<void>;
  /** Null when the route does not exist. */
  customerIdsOfRoute(actor: Actor, routeId: string): Promise<readonly string[] | null>;
  routesOfCustomers(actor: Actor, customerIds: readonly string[]): Promise<ReadonlyMap<string, RouteRef>>;
}

// ---------------------------------------------------------------------------
// Delivery notes
// ---------------------------------------------------------------------------

/** Everything an issued note shows besides its lines, frozen at issue (ADR-0009). */
export interface DeliveryNoteSnapshot {
  readonly supplier: DocumentSupplier;
  readonly customer: { readonly businessName: string; readonly taxId: string };
  readonly deliveryAddress: DeliveryAddress;
  readonly orderNumber: string;
  /** ISO timestamp. */
  readonly orderPlacedAt: string;
  /** ISO date (YYYY-MM-DD). */
  readonly deliveryDate: string;
  readonly routeName: string | null;
}

export interface DeliveryNote {
  readonly id: string;
  readonly orderId: string;
  readonly status: DeliveryNoteStatus;
  readonly number: string | null;
  readonly valued: boolean | null;
  readonly issuedAt: Date | null;
  readonly observations: string | null;
  readonly snapshot: DeliveryNoteSnapshot | null;
  readonly voidedAt: Date | null;
  readonly voidedReason: string | null;
  readonly createdAt: Date;
  readonly lines: readonly DeliveryNoteLine[];
}

export interface IssueRequest {
  readonly noteId: string;
  /** Year of the number, in the business time zone. */
  readonly year: number;
  readonly valued: boolean;
  readonly issuedAt: Date;
  readonly issuedByUserId: string;
  readonly snapshot: DeliveryNoteSnapshot;
}

export interface DeliveryNoteRepository {
  findById(actor: Actor, noteId: string): Promise<DeliveryNote | null>;
  /** Every note of the order (voided included), newest first. */
  listForOrder(actor: Actor, orderId: string): Promise<readonly DeliveryNote[]>;
  /** Fails with `DELIVERY_NOTE_EXISTS` if the order already has a draft or issued note. */
  createDraft(
    actor: Actor,
    draft: { readonly orderId: string; readonly createdByUserId: string; readonly lines: readonly NewDeliveryNoteLine[] },
  ): Promise<Result<{ noteId: string }, AppError>>;
  /** Fails with `DELIVERY_NOTE_NOT_DRAFT` if the note stopped being a draft. */
  saveDraft(actor: Actor, noteId: string, draft: { readonly observations: string | null; readonly lines: readonly DeliveryNoteLine[] }): Promise<Result<void, AppError>>;
  deleteDraft(actor: Actor, noteId: string): Promise<Result<void, AppError>>;
  /** Numbers and freezes the note in one transaction (`DELIVERY_NOTE_NOT_DRAFT` if it changed). */
  issue(actor: Actor, request: IssueRequest): Promise<Result<{ number: string }, AppError>>;
  /** `DELIVERY_NOTE_NOT_ISSUED` if it is no longer issued. */
  void(actor: Actor, request: { readonly noteId: string; readonly reason: string; readonly at: Date; readonly userId: string }): Promise<Result<void, AppError>>;
}

/** Data a PDF is rendered from: only the immutable note (no queries, no calculations; ADR-0012). */
export interface DeliveryNoteDocument {
  readonly number: string;
  readonly issuedAt: Date;
  readonly valued: boolean;
  readonly voided: { readonly at: Date; readonly reason: string } | null;
  readonly observations: string | null;
  readonly snapshot: DeliveryNoteSnapshot;
  readonly lines: readonly DeliveryNoteLine[];
  readonly logo: { readonly bytes: Uint8Array; readonly contentType: string } | null;
}

export interface DeliveryNoteRenderer {
  render(document: DeliveryNoteDocument): Promise<Uint8Array>;
}
