import { requireAdmin, type Session } from "@/modules/identity";
import { notFoundError, type AppError } from "@/shared/kernel/errors";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { Customer } from "../domain/customer";
import { customerListFilterSchema } from "./inputs";
import type { CustomerListPage, CustomerRepository } from "./ports";

export const CUSTOMER_PAGE_SIZE = 25;

export function makeListCustomers(deps: { customers: CustomerRepository }) {
  return async (session: Session | null, input: unknown): Promise<Result<CustomerListPage, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const filter = parseInput(customerListFilterSchema, input);
    if (!filter.ok) return filter;
    return ok(await deps.customers.list(admin.value, { ...filter.value, pageSize: CUSTOMER_PAGE_SIZE }));
  };
}

export function makeGetCustomerForAdmin(deps: { customers: CustomerRepository }) {
  return async (session: Session | null, customerId: string): Promise<Result<Customer, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const customer = await deps.customers.findById(admin.value, customerId);
    return customer ? ok(customer) : err(notFoundError("CUSTOMER_NOT_FOUND", "Customer not found"));
  };
}
