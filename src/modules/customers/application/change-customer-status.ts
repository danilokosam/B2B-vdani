import { requireAdmin, type Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import { conflictError, notFoundError, type AppError } from "@/shared/kernel/errors";
import { parseInput, type SafeParser } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import {
  approveCustomer,
  deactivateCustomer,
  reactivateCustomer,
  rejectCustomer,
  type Customer,
} from "../domain/customer";
import { approveSchema, customerIdSchema, rejectSchema } from "./inputs";
import type { CustomerNotice, CustomerNotifier, CustomerRepository, PriceListDirectory } from "./ports";

type StatusCommand = (session: Session | null, input: unknown) => Promise<Result<Customer, AppError>>;

/**
 * Shared flow for admin status changes: authorize, validate, load, apply the
 * domain transition, then persist with an optimistic status check so two
 * admins acting at once cannot overwrite each other silently.
 */
function statusCommand<I extends { customerId: string }>(
  deps: { customers: CustomerRepository; clock: Clock },
  schema: SafeParser<I>,
  transition: (
    customer: Customer,
    input: I,
    context: { actorUserId: string; at: Date },
  ) => Promise<Result<Customer, AppError>> | Result<Customer, AppError>,
  /** Runs once the change is saved (e.g. the customer's e-mail). */
  afterSave?: (customer: Customer) => Promise<void>,
): StatusCommand {
  return async (session, rawInput) => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const input = parseInput(schema, rawInput);
    if (!input.ok) return input;

    const current = await deps.customers.findById(admin.value, input.value.customerId);
    if (!current) return err(notFoundError("CUSTOMER_NOT_FOUND", "Customer not found"));

    const next = await transition(current, input.value, { actorUserId: admin.value.userId, at: deps.clock.now() });
    if (!next.ok) return next;

    const saved = await deps.customers.saveStatusChange(admin.value, next.value, current.status);
    if (!saved) return err(conflictError("CUSTOMER_STATUS_CHANGED", "The customer was modified by someone else"));
    await afterSave?.(next.value);
    return ok(next.value);
  };
}

const noticeOf = (customer: Customer): CustomerNotice => ({
  customerId: customer.id,
  businessName: customer.businessName,
  contactName: customer.contactName,
  email: customer.email,
  city: customer.billingAddress.city,
});

export function makeApproveCustomer(deps: { customers: CustomerRepository; priceLists: PriceListDirectory; clock: Clock; notifier: CustomerNotifier }) {
  return statusCommand(
    deps,
    approveSchema,
    async (customer, input, context) => {
      if (!(await deps.priceLists.exists({ userId: context.actorUserId }, input.priceListId))) {
        return err(notFoundError("PRICE_LIST_NOT_FOUND", "Price list not found"));
      }
      return approveCustomer(customer, { ...context, priceListId: input.priceListId });
    },
    (approved) => deps.notifier.accountApproved(noticeOf(approved)),
  );
}

export function makeRejectCustomer(deps: { customers: CustomerRepository; clock: Clock; notifier: CustomerNotifier }) {
  return statusCommand(
    deps,
    rejectSchema,
    (customer, input, context) => rejectCustomer(customer, { ...context, reason: input.reason }),
    (rejected) => deps.notifier.accountRejected({ ...noticeOf(rejected), reason: rejected.rejectionReason ?? "" }),
  );
}

export function makeDeactivateCustomer(deps: { customers: CustomerRepository; clock: Clock }) {
  return statusCommand(deps, customerIdSchema, (customer, _input, context) => deactivateCustomer(customer, context));
}

export function makeReactivateCustomer(deps: { customers: CustomerRepository; clock: Clock }) {
  return statusCommand(deps, customerIdSchema, (customer, _input, context) => reactivateCustomer(customer, context));
}
