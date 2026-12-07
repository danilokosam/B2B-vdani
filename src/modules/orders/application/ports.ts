import type { Actor } from "@/shared/kernel/actor";
import type { AppError } from "@/shared/kernel/errors";
import type { LocalDate } from "@/shared/kernel/local-date";
import type { Money } from "@/shared/kernel/money";
import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import type { Result } from "@/shared/kernel/result";
import type { DeliverySchedule } from "../domain/delivery-date-policy";
import type { ConsolidationRow } from "../domain/consolidation";
import type { OrderableFormat } from "../domain/order";
import type { WeekTotal } from "../domain/statistics";
import type { CustomerNotifiedStatus, OrderStatus, StatusChangeRole } from "../domain/order-status";

// ---------------------------------------------------------------------------
// Ports implemented by other modules (wired in the composition root)
// ---------------------------------------------------------------------------

/** Catalog: the formats the actor can currently see, keyed by format id. Archived ones are absent. */
export interface OrderableFormatSource {
  findOrderableFormats(actor: Actor, formatIds: readonly string[]): Promise<ReadonlyMap<string, OrderableFormat>>;
}

/** Pricing: net prices of the current customer's list (resolved in the database). */
export interface OrderingPriceSource {
  netPricesForCurrentCustomer(actor: Actor, formatIds: readonly string[]): Promise<ReadonlyMap<string, Money>>;
}

export interface OrderingAddress {
  readonly addressLine: string;
  readonly city: string;
  readonly postalCode: string;
  readonly province: string;
  readonly instructions: string | null;
}

/** Customer data copied onto an order (ADR-0009). */
export interface OrderingCustomer {
  readonly id: string;
  readonly businessName: string;
  readonly taxId: string;
  readonly priceListId: string | null;
  readonly deliveryAddress: OrderingAddress;
}

/** Customers: the customer placing the order. */
export interface OrderingCustomerSource {
  findForOrdering(actor: Actor, customerId: string): Promise<OrderingCustomer | null>;
}

/** Delivery: the customers assigned to a route; null when the route does not exist. */
export interface RouteCustomerSource {
  customerIdsOfRoute(actor: Actor, routeId: string): Promise<readonly string[] | null>;
}

// ---------------------------------------------------------------------------
// Cart
// ---------------------------------------------------------------------------

export interface CartLine {
  readonly formatId: string;
  readonly quantityMilli: number;
}

export interface Cart {
  readonly customerId: string;
  /** Increases on every change; placing an order checks it (double submission, other tabs). */
  readonly version: number;
  readonly lines: readonly CartLine[];
}

export interface CartRepository {
  /** The customer's cart; an empty cart with version 0 when none exists yet. */
  find(actor: Actor, customerId: string): Promise<Cart>;
  /** Inserts or replaces the given lines and bumps the version. */
  saveLines(actor: Actor, customerId: string, lines: readonly CartLine[]): Promise<void>;
  removeLine(actor: Actor, customerId: string, formatId: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// Delivery settings (ADR-0013)
// ---------------------------------------------------------------------------

export interface DeliverySettings {
  readonly schedule: DeliverySchedule;
  /** Net amount; zero means no minimum. */
  readonly minimumOrder: Money;
}

export interface BlackoutDate {
  readonly date: LocalDate;
  readonly reason: string | null;
}

export interface DeliverySettingsRepository {
  get(actor: Actor): Promise<DeliverySettings>;
  save(actor: Actor, settings: DeliverySettings): Promise<void>;
  /** Blackout dates on or after `from`, ascending. */
  listBlackoutDates(actor: Actor, from: LocalDate): Promise<readonly BlackoutDate[]>;
  /** Fails with `BLACKOUT_DATE_EXISTS` when the date is already blocked. */
  addBlackoutDate(actor: Actor, blackout: BlackoutDate): Promise<Result<void, AppError>>;
  removeBlackoutDate(actor: Actor, date: LocalDate): Promise<void>;
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export interface OrderItemSnapshot {
  readonly productId: string;
  readonly formatId: string;
  readonly productName: string;
  readonly sku: string;
  readonly formatName: string;
  readonly unit: MeasurementUnit;
  readonly decimals: number;
  /** Null for orders placed before Milestone 4 and for formats without one. */
  readonly nominalWeightMilli: number | null;
  readonly quantityMilli: number;
  readonly unitPrice: Money;
  readonly vatRateBp: number;
  readonly lineNet: Money;
}

export interface NewOrder {
  readonly customerId: string;
  readonly placedByUserId: string;
  /** The cart version the order was priced from; placement fails if it changed. */
  readonly cartVersion: number;
  /** Year of the order number, in the business time zone. */
  readonly numberYear: number;
  readonly requestedDeliveryDate: LocalDate;
  readonly priceListId: string | null;
  readonly customerBusinessName: string;
  readonly customerTaxId: string;
  readonly deliveryAddress: OrderingAddress;
  readonly notes: string | null;
  readonly taxBase: Money;
  readonly vatTotal: Money;
  readonly total: Money;
  readonly placedAt: Date;
  readonly items: readonly OrderItemSnapshot[];
}

export interface OrderSummary {
  readonly id: string;
  readonly orderNumber: string;
  readonly status: OrderStatus;
  readonly placedAt: Date;
  readonly requestedDeliveryDate: LocalDate;
  readonly total: Money;
  readonly itemCount: number;
}

export interface OrderPage {
  readonly items: readonly OrderSummary[];
  readonly total: number;
}

export interface StatusHistoryEntry {
  readonly fromStatus: OrderStatus | null;
  readonly toStatus: OrderStatus;
  readonly changedByRole: StatusChangeRole;
  readonly reason: string | null;
  readonly changedAt: Date;
}

/** A stored order line: the snapshot plus its id (delivery notes reference it). */
export interface OrderItem extends OrderItemSnapshot {
  readonly id: string;
}

export interface OrderDetail extends OrderSummary {
  readonly customerId: string;
  readonly customerBusinessName: string;
  readonly customerTaxId: string;
  readonly deliveryAddress: OrderingAddress;
  readonly notes: string | null;
  readonly taxBase: Money;
  readonly vatTotal: Money;
  readonly items: readonly OrderItem[];
  readonly history: readonly StatusHistoryEntry[];
}

export interface AdminOrderSummary extends OrderSummary {
  readonly customerId: string;
  readonly customerBusinessName: string;
}

export interface AdminOrderFilter {
  readonly status?: OrderStatus | undefined;
  readonly deliveryDate?: LocalDate | undefined;
  /** Case-insensitive match on the customer business name or the order number. */
  readonly search?: string | undefined;
  /** Restricts to these customers (route filter); an empty list matches nothing. */
  readonly customerIds?: readonly string[] | undefined;
  readonly page: number;
  readonly pageSize: number;
}

export interface AdminOrderPage {
  readonly items: readonly AdminOrderSummary[];
  readonly total: number;
}

/** An order to deliver on a given day (route sheet, delivery notes). */
export interface DeliveryDayOrder {
  readonly id: string;
  readonly orderNumber: string;
  readonly status: OrderStatus;
  readonly customerId: string;
  readonly customerBusinessName: string;
  readonly deliveryAddress: OrderingAddress;
  readonly itemCount: number;
  readonly total: Money;
}

export interface StatusChange {
  readonly orderId: string;
  readonly from: OrderStatus;
  readonly to: OrderStatus;
  readonly userId: string;
  readonly role: StatusChangeRole;
  readonly reason: string | null;
  readonly at: Date;
}

export interface OrderRepository {
  /**
   * One transaction: checks the cart version (`CART_CHANGED`), assigns the
   * order number, inserts order, items and the first history row, and empties
   * the cart.
   */
  place(actor: Actor, order: NewOrder): Promise<Result<{ orderId: string; orderNumber: string }, AppError>>;
  listForCustomer(actor: Actor, customerId: string, page: { readonly page: number; readonly pageSize: number }): Promise<OrderPage>;
  /** Any order the actor can read (RLS); use cases check ownership. */
  findById(actor: Actor, orderId: string): Promise<OrderDetail | null>;
  /** Updates only if the status is still `from` (`ORDER_STATUS_CHANGED`), and writes history. */
  changeStatus(actor: Actor, change: StatusChange): Promise<Result<void, AppError>>;
  /** Admin dashboard: newest delivery date first, then newest placement. */
  listForAdmin(actor: Actor, filter: AdminOrderFilter): Promise<AdminOrderPage>;
  /** Order lines of orders to deliver on `date` with one of `statuses` (one query). */
  consolidationRows(actor: Actor, query: { readonly date: LocalDate; readonly statuses: readonly OrderStatus[] }): Promise<readonly ConsolidationRow[]>;
  /** Every non-cancelled order to deliver on `date`, by customer name. */
  listForDeliveryDate(actor: Actor, date: LocalDate): Promise<readonly DeliveryDayOrder[]>;
}

/** What the order e-mails need (ADR-0022 §1). Amounts are exact decimal strings, dates ISO. */
export interface OrderNotice {
  readonly orderId: string;
  readonly orderNumber: string;
  readonly customerId: string;
  readonly businessName: string;
  readonly deliveryDate: string;
  readonly total: string;
}

/**
 * Called after the order or the status change is saved. Implementations never
 * throw: an e-mail problem must not turn a saved order into an error (ADR-0011).
 */
export interface OrderNotifier {
  orderPlaced(actor: Actor, notice: OrderNotice): Promise<void>;
  orderStatusChanged(actor: Actor, notice: OrderNotice & { readonly status: CustomerNotifiedStatus; readonly reason: string | null }): Promise<void>;
}

// ---------------------------------------------------------------------------
// Statistics (ADR-0031): read-only aggregates of non-cancelled orders
// ---------------------------------------------------------------------------

/** Customers: ids of the customers that are active now. */
export interface ActiveCustomerSource {
  activeCustomerIds(actor: Actor): Promise<readonly string[]>;
}

export interface DateRange {
  readonly from: LocalDate;
  /** Inclusive. */
  readonly to: LocalDate;
}

/** A product format's totals; the quantity is in the format's own unit (ADR-0008). */
export interface FormatTotal {
  readonly formatId: string;
  /** Names as in the most recent order of the range. */
  readonly productName: string;
  readonly formatName: string;
  readonly sku: string;
  readonly unit: MeasurementUnit;
  readonly decimals: number;
  readonly quantityMilli: number;
  readonly net: Money;
  readonly orderCount: number;
}

export interface CustomerTotal {
  readonly customerId: string;
  /** As in the customer's most recent order of the range. */
  readonly businessName: string;
  readonly net: Money;
  readonly orderCount: number;
  readonly lastDeliveryDate: LocalDate;
}

export interface CustomerLastOrder {
  readonly customerId: string;
  readonly businessName: string;
  readonly lastDeliveryDate: LocalDate;
}

export interface OrderHighlightCounts {
  readonly pending: number;
  readonly forDate: number;
}

export interface OrderStatisticsRepository {
  /** Net amount and order count per ISO week (Monday) of requested delivery date. */
  weeklyTotals(actor: Actor, range: DateRange): Promise<readonly WeekTotal[]>;
  /** Formats by net amount, highest first. */
  topFormats(actor: Actor, range: DateRange, limit: number): Promise<readonly FormatTotal[]>;
  /** Customers by net amount, highest first. */
  topCustomers(actor: Actor, range: DateRange, limit: number): Promise<readonly CustomerTotal[]>;
  /**
   * Among `customerIds`, those whose latest order is due on or before
   * `onOrBefore`, oldest first. Customers without orders are absent.
   */
  customersLastOrderedBefore(actor: Actor, query: { readonly customerIds: readonly string[]; readonly onOrBefore: LocalDate; readonly limit: number }): Promise<readonly CustomerLastOrder[]>;
  /** Orders waiting for confirmation, and non-cancelled orders due on `date`. */
  highlightCounts(actor: Actor, date: LocalDate): Promise<OrderHighlightCounts>;
}
