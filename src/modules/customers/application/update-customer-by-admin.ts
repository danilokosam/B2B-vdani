import { requireAdmin, type Session } from "@/modules/identity";
import { businessRuleError, notFoundError, type AppError } from "@/shared/kernel/errors";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { Customer } from "../domain/customer";
import { adminCustomerUpdateSchema } from "./inputs";
import type { CustomerRepository, PriceListDirectory } from "./ports";

/** Admin edit of a customer's business data and price-list assignment. Status changes have their own use cases. */
export function makeUpdateCustomerByAdmin(deps: { customers: CustomerRepository; priceLists: PriceListDirectory }) {
  return async (session: Session | null, customerId: string, input: unknown): Promise<Result<Customer, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const parsed = parseInput(adminCustomerUpdateSchema, input);
    if (!parsed.ok) return parsed;
    const data = parsed.value;

    const current = await deps.customers.findById(admin.value, customerId);
    if (!current) return err(notFoundError("CUSTOMER_NOT_FOUND", "Customer not found"));

    if (data.priceListId === null && current.status === "ACTIVE") {
      return err(businessRuleError("PRICE_LIST_REQUIRED", "An active customer must have a price list assigned"));
    }
    if (data.priceListId !== null && !(await deps.priceLists.exists(admin.value, data.priceListId))) {
      return err(notFoundError("PRICE_LIST_NOT_FOUND", "Price list not found"));
    }

    const updated: Customer = { ...current, ...data };
    const saved = await deps.customers.saveDetails(admin.value, updated);
    return saved.ok ? ok(updated) : saved;
  };
}
