import { businessRuleError, validationError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";

export const CUSTOMER_STATUSES = ["PENDING_APPROVAL", "ACTIVE", "REJECTED", "DEACTIVATED"] as const;
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export const BUSINESS_TYPES = ["RESTAURANT", "BAKERY", "GROCERY", "RETAILER", "DISTRIBUTOR", "OTHER"] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

export interface PostalAddress {
  readonly line: string;
  readonly city: string;
  readonly postalCode: string;
  readonly province: string;
}

export interface DeliveryAddress extends PostalAddress {
  readonly instructions: string | null;
}

/** A B2B customer account (a registration is a customer in PENDING_APPROVAL). */
export interface Customer {
  readonly id: string;
  readonly businessName: string;
  readonly taxId: string;
  readonly businessType: BusinessType;
  readonly contactName: string;
  readonly email: string;
  readonly phone: string;
  readonly billingAddress: PostalAddress;
  readonly deliveryAddress: DeliveryAddress;
  readonly estimatedOrderVolume: string | null;
  /** Internal admin notes; never shown to the customer. */
  readonly notes: string | null;
  readonly status: CustomerStatus;
  readonly priceListId: string | null;
  readonly approvedAt: Date | null;
  readonly approvedByUserId: string | null;
  readonly rejectedAt: Date | null;
  readonly rejectedByUserId: string | null;
  readonly rejectionReason: string | null;
  readonly deactivatedAt: Date | null;
  readonly createdAt: Date;
}

export const REJECTION_REASON_MAX_LENGTH = 500;

interface TransitionContext {
  readonly actorUserId: string;
  readonly at: Date;
}

const invalidTransition = (from: CustomerStatus, action: string) =>
  err(businessRuleError("INVALID_STATUS_TRANSITION", `Cannot ${action} a customer in status ${from}`, { from }));

const priceListRequired = () =>
  err(businessRuleError("PRICE_LIST_REQUIRED", "An active customer must have a price list assigned"));

/** PENDING_APPROVAL → ACTIVE. A price list is required so the customer can see prices. */
export function approveCustomer(
  customer: Customer,
  { priceListId, actorUserId, at }: TransitionContext & { readonly priceListId: string },
): Result<Customer, AppError> {
  if (customer.status !== "PENDING_APPROVAL") return invalidTransition(customer.status, "approve");
  if (!priceListId) return priceListRequired();
  return ok({ ...customer, status: "ACTIVE", priceListId, approvedAt: at, approvedByUserId: actorUserId });
}

/** PENDING_APPROVAL → REJECTED (terminal in the MVP). */
export function rejectCustomer(
  customer: Customer,
  { reason, actorUserId, at }: TransitionContext & { readonly reason: string },
): Result<Customer, AppError> {
  if (customer.status !== "PENDING_APPROVAL") return invalidTransition(customer.status, "reject");
  const trimmed = reason.trim();
  if (!trimmed) return err(validationError("REJECTION_REASON_REQUIRED", "A rejection reason is required"));
  if (trimmed.length > REJECTION_REASON_MAX_LENGTH) {
    return err(validationError("REJECTION_REASON_TOO_LONG", "Rejection reason is too long"));
  }
  return ok({ ...customer, status: "REJECTED", rejectionReason: trimmed, rejectedAt: at, rejectedByUserId: actorUserId });
}

/** ACTIVE → DEACTIVATED: the customer keeps its data but loses access to the private area. */
export function deactivateCustomer(customer: Customer, { at }: TransitionContext): Result<Customer, AppError> {
  if (customer.status !== "ACTIVE") return invalidTransition(customer.status, "deactivate");
  return ok({ ...customer, status: "DEACTIVATED", deactivatedAt: at });
}

/** DEACTIVATED → ACTIVE. */
export function reactivateCustomer(customer: Customer, _context: TransitionContext): Result<Customer, AppError> {
  if (customer.status !== "DEACTIVATED") return invalidTransition(customer.status, "reactivate");
  if (!customer.priceListId) return priceListRequired();
  return ok({ ...customer, status: "ACTIVE", deactivatedAt: null });
}

export function canPlaceOrders(customer: Pick<Customer, "status">): boolean {
  return customer.status === "ACTIVE";
}

/** Customers may edit their own contact data only while their account is usable. */
export function canEditOwnProfile(customer: Pick<Customer, "status">): boolean {
  return customer.status === "PENDING_APPROVAL" || customer.status === "ACTIVE";
}
