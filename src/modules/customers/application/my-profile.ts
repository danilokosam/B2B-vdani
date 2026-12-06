import { requireCustomer, type Session } from "@/modules/identity";
import { businessRuleError, notFoundError, type AppError } from "@/shared/kernel/errors";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { canEditOwnProfile, type Customer } from "../domain/customer";
import { profileUpdateSchema } from "./inputs";
import type { CustomerRepository } from "./ports";

/** What a customer may see about its own account (internal admin notes are excluded). */
export type CustomerProfile = Omit<Customer, "notes" | "approvedByUserId" | "rejectedByUserId">;

const toProfile = ({ notes: _notes, approvedByUserId: _a, rejectedByUserId: _r, ...profile }: Customer): CustomerProfile =>
  profile;

export function makeGetMyCustomerProfile(deps: { customers: CustomerRepository }) {
  return async (session: Session | null): Promise<Result<CustomerProfile, AppError>> => {
    const actor = requireCustomer(session);
    if (!actor.ok) return actor;
    const customer = await deps.customers.findById(actor.value, actor.value.customerId);
    return customer ? ok(toProfile(customer)) : err(notFoundError("CUSTOMER_NOT_FOUND", "Customer not found"));
  };
}

/** Customers may change only contact person, phone and delivery address (MILESTONE.md decision 5). */
export function makeUpdateMyCustomerProfile(deps: { customers: CustomerRepository }) {
  return async (session: Session | null, input: unknown): Promise<Result<void, AppError>> => {
    const actor = requireCustomer(session);
    if (!actor.ok) return actor;
    // Unknown keys (e.g. status, priceListId) are stripped by the schema.
    const parsed = parseInput(profileUpdateSchema, input);
    if (!parsed.ok) return parsed;

    const customer = await deps.customers.findById(actor.value, actor.value.customerId);
    if (!customer) return err(notFoundError("CUSTOMER_NOT_FOUND", "Customer not found"));
    if (!canEditOwnProfile(customer)) {
      return err(businessRuleError("PROFILE_NOT_EDITABLE", "The profile cannot be edited in the current account status"));
    }
    await deps.customers.saveProfile(actor.value, customer.id, parsed.value);
    return ok(undefined);
  };
}
