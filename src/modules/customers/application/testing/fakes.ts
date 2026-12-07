import type { Actor } from "@/shared/kernel/actor";
import { conflictError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { Customer, CustomerStatus } from "../../domain/customer";
import type {
  AccountProvisioner,
  CustomerLink,
  CustomerListFilter,
  CustomerListPage,
  CustomerNotice,
  CustomerNotifier,
  CustomerProfileUpdate,
  CustomerRepository,
  NewCustomerRegistration,
  PriceListDirectory,
} from "../ports";

/** Records the notifications the use cases ask for. */
export class FakeCustomerNotifier implements CustomerNotifier {
  readonly events: { type: string; notice: CustomerNotice | (CustomerNotice & { reason: string }) }[] = [];
  async registrationReceived(notice: CustomerNotice) {
    this.events.push({ type: "registrationReceived", notice });
  }
  async accountApproved(notice: CustomerNotice) {
    this.events.push({ type: "accountApproved", notice });
  }
  async accountRejected(notice: CustomerNotice & { reason: string }) {
    this.events.push({ type: "accountRejected", notice });
  }
}

/** In-memory test doubles for customers ports (no RLS: authorization is the use cases' job). */
export class FakeCustomerRepository implements CustomerRepository {
  readonly customers = new Map<string, Customer>();
  readonly userLinks = new Map<string, string>(); // userId -> customerId
  failOnCreate = false;
  simulateConcurrentStatusChange = false;
  private sequence = 0;

  async existsWithTaxId(taxId: string): Promise<boolean> {
    return [...this.customers.values()].some((c) => c.taxId === taxId);
  }

  async createRegistration(registration: NewCustomerRegistration): Promise<{ customerId: string }> {
    if (this.failOnCreate) throw new Error("database unavailable");
    this.sequence += 1;
    const id = `00000000-0000-4000-8000-${String(this.sequence).padStart(12, "0")}`;
    const { userId, ...data } = registration;
    this.customers.set(id, {
      ...data,
      id,
      status: "PENDING_APPROVAL",
      priceListId: null,
      notes: null,
      approvedAt: null,
      approvedByUserId: null,
      rejectedAt: null,
      rejectedByUserId: null,
      rejectionReason: null,
      deactivatedAt: null,
      createdAt: new Date("2026-12-06T10:00:00Z"),
    });
    this.userLinks.set(userId, id);
    return { customerId: id };
  }

  async findById(_actor: Actor, id: string): Promise<Customer | null> {
    return this.customers.get(id) ?? null;
  }

  async list(_actor: Actor, filter: CustomerListFilter): Promise<CustomerListPage> {
    const items = [...this.customers.values()].filter((c) => !filter.status || c.status === filter.status);
    return { items, total: items.length };
  }

  async saveStatusChange(_actor: Actor, customer: Customer, expectedStatus: CustomerStatus): Promise<boolean> {
    const current = this.customers.get(customer.id);
    if (!current || current.status !== expectedStatus || this.simulateConcurrentStatusChange) return false;
    this.customers.set(customer.id, customer);
    return true;
  }

  async saveDetails(_actor: Actor, customer: Customer): Promise<Result<void, AppError>> {
    const duplicate = [...this.customers.values()].some((c) => c.id !== customer.id && c.taxId === customer.taxId);
    if (duplicate) return err(conflictError("TAX_ID_ALREADY_REGISTERED", "Tax id already registered"));
    this.customers.set(customer.id, customer);
    return ok(undefined);
  }

  async saveProfile(_actor: Actor, customerId: string, profile: CustomerProfileUpdate): Promise<void> {
    const current = this.customers.get(customerId);
    if (!current) throw new Error("not found");
    this.customers.set(customerId, { ...current, ...profile });
  }

  async countByPriceList(): Promise<ReadonlyMap<string, number>> {
    const counts = new Map<string, number>();
    for (const c of this.customers.values()) {
      if (c.priceListId) counts.set(c.priceListId, (counts.get(c.priceListId) ?? 0) + 1);
    }
    return counts;
  }

  async activeIds(): Promise<readonly string[]> {
    return [...this.customers.values()].filter((c) => c.status === "ACTIVE").map((c) => c.id);
  }

  async findLinkForUser(actor: Actor): Promise<CustomerLink | null> {
    const id = this.userLinks.get(actor.userId);
    const customer = id ? this.customers.get(id) : undefined;
    return customer ? { id: customer.id, status: customer.status, businessName: customer.businessName } : null;
  }
}

export class FakeAccountProvisioner implements AccountProvisioner {
  readonly accounts = new Map<string, { email: string; fullName: string }>();
  private sequence = 0;

  async provisionCustomerAccount(input: {
    email: string;
    password: string;
    fullName: string;
  }): Promise<Result<{ userId: string }, AppError>> {
    if ([...this.accounts.values()].some((a) => a.email === input.email)) {
      return err(conflictError("EMAIL_ALREADY_REGISTERED", "Email already registered"));
    }
    this.sequence += 1;
    const userId = `00000000-0000-4000-9000-${String(this.sequence).padStart(12, "0")}`;
    this.accounts.set(userId, { email: input.email, fullName: input.fullName });
    return ok({ userId });
  }

  async removeAccount(userId: string): Promise<void> {
    this.accounts.delete(userId);
  }
}

export class FakePriceListDirectory implements PriceListDirectory {
  constructor(readonly ids: Set<string>) {}

  async exists(_actor: Actor, priceListId: string): Promise<boolean> {
    return this.ids.has(priceListId);
  }
}
