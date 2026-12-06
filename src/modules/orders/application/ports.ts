import type { Actor } from "@/shared/kernel/actor";
import type { AppError } from "@/shared/kernel/errors";
import type { LocalDate } from "@/shared/kernel/local-date";
import type { Money } from "@/shared/kernel/money";
import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import type { Result } from "@/shared/kernel/result";
import type { DeliverySchedule } from "../domain/delivery-date-policy";
import type { OrderableFormat } from "../domain/order";
import type { OrderStatus, StatusChangeRole } from "../domain/order-status";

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

export interface OrderDetail extends OrderSummary {
  readonly customerId: string;
  readonly customerBusinessName: string;
  readonly customerTaxId: string;
  readonly deliveryAddress: OrderingAddress;
  readonly notes: string | null;
  readonly taxBase: Money;
  readonly vatTotal: Money;
  readonly items: readonly OrderItemSnapshot[];
  readonly history: readonly StatusHistoryEntry[];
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
}
