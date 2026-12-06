import type { Role } from "./app-user";

/**
 * Status of the customer account a user belongs to. Owned by the customers
 * module; mirrored here so identity does not depend on another module's domain.
 * The composition root's type-checked wiring keeps both in sync.
 */
export type LinkedCustomerStatus = "PENDING_APPROVAL" | "ACTIVE" | "REJECTED" | "DEACTIVATED";

export interface LinkedCustomer {
  readonly id: string;
  readonly status: LinkedCustomerStatus;
  readonly businessName: string;
}

/** Who is making the request, resolved on the server for every request. */
export interface Session {
  readonly userId: string;
  readonly email: string;
  readonly fullName: string;
  readonly role: Role;
  /** Present for CUSTOMER users linked to a customer account. */
  readonly customer: LinkedCustomer | null;
}
