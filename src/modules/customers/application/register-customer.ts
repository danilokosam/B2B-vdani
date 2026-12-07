import { conflictError, type AppError } from "@/shared/kernel/errors";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { registrationSchema } from "./inputs";
import type { AccountProvisioner, CustomerNotifier, CustomerRepository } from "./ports";

/**
 * Public B2B application form. Creates the login and a customer in
 * PENDING_APPROVAL; an administrator must approve it before any private data
 * (catalog, prices) becomes visible.
 */
export function makeRegisterCustomer(deps: { customers: CustomerRepository; accounts: AccountProvisioner; notifier: CustomerNotifier }) {
  return async (input: unknown): Promise<Result<{ customerId: string }, AppError>> => {
    const parsed = parseInput(registrationSchema, input);
    if (!parsed.ok) return parsed;
    const data = parsed.value;

    // Checked first so a duplicate business never creates a login. The unique
    // constraint still protects against races.
    if (await deps.customers.existsWithTaxId(data.taxId)) {
      return err(conflictError("TAX_ID_ALREADY_REGISTERED", "A customer with this tax id already exists"));
    }

    const account = await deps.accounts.provisionCustomerAccount({
      email: data.email,
      password: data.password,
      fullName: data.contactName,
    });
    if (!account.ok) return account;

    let created: { customerId: string };
    try {
      created = await deps.customers.createRegistration({
        userId: account.value.userId,
        businessName: data.businessName,
        taxId: data.taxId,
        businessType: data.businessType,
        contactName: data.contactName,
        email: data.email,
        phone: data.phone,
        billingAddress: data.billingAddress,
        deliveryAddress: data.deliveryAddress ?? { ...data.billingAddress, instructions: null },
        estimatedOrderVolume: data.estimatedOrderVolume,
      });
    } catch (error) {
      // Compensation: never leave a login without a customer.
      await deps.accounts.removeAccount(account.value.userId);
      throw error;
    }
    // After the registration is saved, outside the compensation block.
    await deps.notifier.registrationReceived({
      customerId: created.customerId,
      businessName: data.businessName,
      contactName: data.contactName,
      email: data.email,
      city: data.billingAddress.city,
    });
    return ok(created);
  };
}
