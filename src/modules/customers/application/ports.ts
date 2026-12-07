import type { Actor } from "@/shared/kernel/actor";
import type { AppError } from "@/shared/kernel/errors";
import type { Result } from "@/shared/kernel/result";
import type { Customer, CustomerStatus, DeliveryAddress } from "../domain/customer";

export type NewCustomerRegistration = Pick<
  Customer,
  | "businessName"
  | "taxId"
  | "businessType"
  | "contactName"
  | "email"
  | "phone"
  | "billingAddress"
  | "deliveryAddress"
  | "estimatedOrderVolume"
> & {
  /** Login that will act for this customer. */
  readonly userId: string;
};

export interface CustomerProfileUpdate {
  readonly contactName: string;
  readonly phone: string;
  readonly deliveryAddress: DeliveryAddress;
}

export interface CustomerListFilter {
  readonly status?: CustomerStatus;
  /** Matches business name, tax id, contact or email (case-insensitive). */
  readonly search?: string;
  readonly page?: number;
  readonly pageSize?: number;
}

export type CustomerSummary = Pick<
  Customer,
  "id" | "businessName" | "taxId" | "businessType" | "contactName" | "email" | "phone" | "status" | "createdAt"
>;

export interface CustomerListPage {
  readonly items: readonly CustomerSummary[];
  readonly total: number;
}

export interface CustomerLink {
  readonly id: string;
  readonly status: CustomerStatus;
  readonly businessName: string;
}

export interface CustomerRepository {
  /** System check during public registration (no user context). */
  existsWithTaxId(taxId: string): Promise<boolean>;
  /** System operation: customer + user link + delivery address in one transaction. */
  createRegistration(registration: NewCustomerRegistration): Promise<{ customerId: string }>;
  findById(actor: Actor, customerId: string): Promise<Customer | null>;
  list(actor: Actor, filter: CustomerListFilter): Promise<CustomerListPage>;
  /**
   * Persists a status transition only if the stored status still equals
   * `expectedStatus` (optimistic check). Returns false if it changed meanwhile.
   */
  saveStatusChange(actor: Actor, customer: Customer, expectedStatus: CustomerStatus): Promise<boolean>;
  /** Admin edit of business data. Duplicate tax id → `TAX_ID_ALREADY_REGISTERED`. */
  saveDetails(actor: Actor, customer: Customer): Promise<Result<void, AppError>>;
  saveProfile(actor: Actor, customerId: string, profile: CustomerProfileUpdate): Promise<void>;
  findLinkForUser(actor: Actor): Promise<CustomerLink | null>;
  /** Customers (any status) per assigned price list, so a list in use is never archived. */
  countByPriceList(actor: Actor): Promise<ReadonlyMap<string, number>>;
  /** Ids of the customers that are ACTIVE now (order statistics, ADR-0031). */
  activeIds(actor: Actor): Promise<readonly string[]>;
}

/** Account creation, provided by the identity module through the composition root. */
export interface AccountProvisioner {
  provisionCustomerAccount(input: {
    email: string;
    password: string;
    fullName: string;
  }): Promise<Result<{ userId: string }, AppError>>;
  removeAccount(userId: string): Promise<void>;
}

/** Read access to price lists, provided by the pricing module through the composition root. */
export interface PriceListDirectory {
  exists(actor: Actor, priceListId: string): Promise<boolean>;
}

/** What the notification e-mails need to know about a customer (ADR-0022 §1). */
export interface CustomerNotice {
  readonly customerId: string;
  readonly businessName: string;
  readonly contactName: string;
  readonly email: string;
  readonly city: string;
}

/**
 * Called after the change is saved. Implementations never throw: an e-mail
 * problem must not turn a saved registration or decision into an error (ADR-0011).
 */
export interface CustomerNotifier {
  registrationReceived(notice: CustomerNotice): Promise<void>;
  accountApproved(notice: CustomerNotice): Promise<void>;
  accountRejected(notice: CustomerNotice & { readonly reason: string }): Promise<void>;
}
