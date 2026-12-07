import { businessRuleError, forbiddenError, validationError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";

export const ORDER_STATUSES = ["PENDING", "CONFIRMED", "PREPARING", "READY_FOR_DELIVERY", "IN_DELIVERY", "DELIVERED", "CANCELLED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type StatusChangeRole = "ADMIN" | "CUSTOMER";

/**
 * ADR-0010 as data: every allowed transition and who may perform it. Anything
 * not listed is refused, so no state can be skipped or reversed.
 */
const TRANSITIONS: ReadonlyMap<string, readonly StatusChangeRole[]> = new Map([
  ["PENDING>CONFIRMED", ["ADMIN"]],
  ["CONFIRMED>PREPARING", ["ADMIN"]],
  ["PREPARING>READY_FOR_DELIVERY", ["ADMIN"]],
  ["READY_FOR_DELIVERY>IN_DELIVERY", ["ADMIN"]],
  ["IN_DELIVERY>DELIVERED", ["ADMIN"]],
  ["PENDING>CANCELLED", ["ADMIN", "CUSTOMER"]],
  ["CONFIRMED>CANCELLED", ["ADMIN"]],
  ["PREPARING>CANCELLED", ["ADMIN"]],
  ["READY_FOR_DELIVERY>CANCELLED", ["ADMIN"]],
  ["IN_DELIVERY>CANCELLED", ["ADMIN"]],
]);

export const isTerminal = (status: OrderStatus): boolean => status === "DELIVERED" || status === "CANCELLED";

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export function checkStatusTransition(change: {
  readonly from: OrderStatus;
  readonly to: OrderStatus;
  readonly role: StatusChangeRole;
  readonly reason?: string | null;
}): Result<void, AppError> {
  const roles = TRANSITIONS.get(`${change.from}>${change.to}`);
  if (!roles) {
    return err(businessRuleError("INVALID_STATUS_TRANSITION", "This status change is not allowed", { from: change.from, to: change.to }));
  }
  if (!roles.includes(change.role)) {
    return err(forbiddenError("STATUS_CHANGE_NOT_ALLOWED", "Your role cannot perform this status change"));
  }
  // Admin cancellations are operational decisions the customer will ask about.
  if (change.to === "CANCELLED" && change.role === "ADMIN" && !change.reason?.trim()) {
    return err(validationError("CANCELLATION_REASON_REQUIRED", "A reason is required to cancel an order"));
  }
  return ok(undefined);
}

/** The statuses `role` may move an order to from `from`, in lifecycle order (for the admin UI). */
export function nextStatuses(from: OrderStatus, role: StatusChangeRole): OrderStatus[] {
  return ORDER_STATUSES.filter((to) => TRANSITIONS.get(`${from}>${to}`)?.includes(role) ?? false);
}

/**
 * Admin status changes the customer is told about by e-mail (ADR-0022 §1).
 * Preparation steps are internal; the customer's own cancellation needs no e-mail.
 */
export const CUSTOMER_NOTIFIED_STATUSES = ["CONFIRMED", "CANCELLED", "IN_DELIVERY"] as const;
export type CustomerNotifiedStatus = (typeof CUSTOMER_NOTIFIED_STATUSES)[number];

export function isCustomerNotified(status: OrderStatus): status is CustomerNotifiedStatus {
  return (CUSTOMER_NOTIFIED_STATUSES as readonly string[]).includes(status);
}
