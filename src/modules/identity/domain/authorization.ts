import { forbiddenError, unauthenticatedError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { LinkedCustomerStatus, Session } from "./session";

export interface AdminActor {
  readonly userId: string;
}

export interface CustomerActor {
  readonly userId: string;
  readonly customerId: string;
  readonly customerStatus: LinkedCustomerStatus;
}

const authenticationRequired = () => err(unauthenticatedError("AUTHENTICATION_REQUIRED", "Sign-in required"));

export function requireAdmin(session: Session | null): Result<AdminActor, AppError> {
  if (!session) return authenticationRequired();
  if (session.role !== "ADMIN") return err(forbiddenError("ADMIN_ROLE_REQUIRED", "Administrator role required"));
  return ok({ userId: session.userId });
}

/** Any customer user, whatever the customer's status (e.g. to show a "pending approval" page). */
export function requireCustomer(session: Session | null): Result<CustomerActor, AppError> {
  if (!session) return authenticationRequired();
  if (session.role !== "CUSTOMER" || !session.customer) {
    return err(forbiddenError("CUSTOMER_ROLE_REQUIRED", "Customer account required"));
  }
  return ok({ userId: session.userId, customerId: session.customer.id, customerStatus: session.customer.status });
}

/** A customer allowed to use the private area (catalog, orders). */
export function requireActiveCustomer(session: Session | null): Result<CustomerActor, AppError> {
  const customer = requireCustomer(session);
  if (!customer.ok) return customer;
  if (customer.value.customerStatus !== "ACTIVE") {
    return err(forbiddenError("CUSTOMER_NOT_ACTIVE", "Customer account is not active"));
  }
  return customer;
}
