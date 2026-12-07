import { and, count, desc, eq, ilike, isNotNull, or, type SQL } from "drizzle-orm";
import type { Database, DatabaseTransaction } from "@/shared/infrastructure/db/client";
import { isUniqueViolation } from "@/shared/infrastructure/db/errors";
import { likePattern } from "@/shared/infrastructure/db/like";
import { withPrivilegedTransaction, withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import { conflictError, InfrastructureError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import type {
  CustomerLink,
  CustomerListFilter,
  CustomerListPage,
  CustomerProfileUpdate,
  CustomerRepository,
  NewCustomerRegistration,
} from "../application/ports";
import type { Customer, CustomerStatus, DeliveryAddress } from "../domain/customer";
import { customerDeliveryAddresses, customers, customerUsers } from "./persistence/customers.schema";

const TAX_ID_CONSTRAINT = "customers_tax_id_unique";
const DEFAULT_PAGE_SIZE = 25;

const customerColumns = {
  id: customers.id,
  businessName: customers.businessName,
  taxId: customers.taxId,
  businessType: customers.businessType,
  contactName: customers.contactName,
  email: customers.email,
  phone: customers.phone,
  billingAddressLine: customers.billingAddressLine,
  billingCity: customers.billingCity,
  billingPostalCode: customers.billingPostalCode,
  billingProvince: customers.billingProvince,
  estimatedOrderVolume: customers.estimatedOrderVolume,
  notes: customers.notes,
  status: customers.status,
  priceListId: customers.priceListId,
  approvedAt: customers.approvedAt,
  approvedByUserId: customers.approvedByUserId,
  rejectedAt: customers.rejectedAt,
  rejectedByUserId: customers.rejectedByUserId,
  rejectionReason: customers.rejectionReason,
  deactivatedAt: customers.deactivatedAt,
  createdAt: customers.createdAt,
  deliveryLine: customerDeliveryAddresses.addressLine,
  deliveryCity: customerDeliveryAddresses.city,
  deliveryPostalCode: customerDeliveryAddresses.postalCode,
  deliveryProvince: customerDeliveryAddresses.province,
  deliveryInstructions: customerDeliveryAddresses.instructions,
};

type CustomerRow = {
  [K in keyof typeof customerColumns]: (typeof customerColumns)[K]["_"]["data"] | null;
};

function toCustomer(row: CustomerRow): Customer {
  const required = <T>(value: T | null, column: string): T => {
    if (value === null) throw new InfrastructureError(`Customer row is missing ${column}`);
    return value;
  };
  return {
    id: required(row.id, "id"),
    businessName: required(row.businessName, "business_name"),
    taxId: required(row.taxId, "tax_id"),
    businessType: required(row.businessType, "business_type"),
    contactName: required(row.contactName, "contact_name"),
    email: required(row.email, "email"),
    phone: required(row.phone, "phone"),
    billingAddress: {
      line: required(row.billingAddressLine, "billing_address_line"),
      city: required(row.billingCity, "billing_city"),
      postalCode: required(row.billingPostalCode, "billing_postal_code"),
      province: required(row.billingProvince, "billing_province"),
    },
    // Every customer gets a default address at registration; the join is defensive.
    deliveryAddress: {
      line: row.deliveryLine ?? row.billingAddressLine ?? "",
      city: row.deliveryCity ?? row.billingCity ?? "",
      postalCode: row.deliveryPostalCode ?? row.billingPostalCode ?? "",
      province: row.deliveryProvince ?? row.billingProvince ?? "",
      instructions: row.deliveryInstructions,
    },
    estimatedOrderVolume: row.estimatedOrderVolume,
    notes: row.notes,
    status: required(row.status, "status"),
    priceListId: row.priceListId,
    approvedAt: row.approvedAt,
    approvedByUserId: row.approvedByUserId,
    rejectedAt: row.rejectedAt,
    rejectedByUserId: row.rejectedByUserId,
    rejectionReason: row.rejectionReason,
    deactivatedAt: row.deactivatedAt,
    createdAt: required(row.createdAt, "created_at"),
  };
}

const deliveryAddressValues = (address: DeliveryAddress) => ({
  addressLine: address.line,
  city: address.city,
  postalCode: address.postalCode,
  province: address.province,
  instructions: address.instructions,
});

/** Escapes LIKE wildcards so user search text is matched literally. */

export class DrizzleCustomerRepository implements CustomerRepository {
  constructor(private readonly db: Database) {}

  async existsWithTaxId(taxId: string): Promise<boolean> {
    // Privileged: runs during public registration, before any user exists.
    const rows = await withPrivilegedTransaction(this.db, (tx) =>
      tx.select({ id: customers.id }).from(customers).where(eq(customers.taxId, taxId)),
    );
    return rows.length > 0;
  }

  async createRegistration(registration: NewCustomerRegistration): Promise<{ customerId: string }> {
    // Privileged: the new user has no customer yet, so no RLS policy could allow these inserts.
    return withPrivilegedTransaction(this.db, async (tx) => {
      const [created] = await tx
        .insert(customers)
        .values({
          businessName: registration.businessName,
          taxId: registration.taxId,
          businessType: registration.businessType,
          contactName: registration.contactName,
          email: registration.email,
          phone: registration.phone,
          billingAddressLine: registration.billingAddress.line,
          billingCity: registration.billingAddress.city,
          billingPostalCode: registration.billingAddress.postalCode,
          billingProvince: registration.billingAddress.province,
          estimatedOrderVolume: registration.estimatedOrderVolume,
        })
        .returning({ id: customers.id });
      if (!created) throw new InfrastructureError("Customer insert returned no row");

      await tx.insert(customerUsers).values({ customerId: created.id, userId: registration.userId });
      await tx
        .insert(customerDeliveryAddresses)
        .values({ customerId: created.id, isDefault: true, ...deliveryAddressValues(registration.deliveryAddress) });
      return { customerId: created.id };
    });
  }

  async findById(actor: Actor, customerId: string): Promise<Customer | null> {
    const rows = await withUserContext(this.db, actor, (tx) =>
      tx
        .select(customerColumns)
        .from(customers)
        .leftJoin(
          customerDeliveryAddresses,
          and(eq(customerDeliveryAddresses.customerId, customers.id), eq(customerDeliveryAddresses.isDefault, true)),
        )
        .where(eq(customers.id, customerId)),
    );
    return rows[0] ? toCustomer(rows[0]) : null;
  }

  async list(actor: Actor, filter: CustomerListFilter): Promise<CustomerListPage> {
    const conditions: SQL[] = [];
    if (filter.status) conditions.push(eq(customers.status, filter.status));
    if (filter.search) {
      const pattern = likePattern(filter.search);
      const match = or(
        ilike(customers.businessName, pattern),
        ilike(customers.taxId, pattern),
        ilike(customers.contactName, pattern),
        ilike(customers.email, pattern),
      );
      if (match) conditions.push(match);
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const pageSize = filter.pageSize ?? DEFAULT_PAGE_SIZE;
    const page = Math.max(1, filter.page ?? 1);

    return withUserContext(this.db, actor, async (tx) => {
      const items = await tx
        .select({
          id: customers.id,
          businessName: customers.businessName,
          taxId: customers.taxId,
          businessType: customers.businessType,
          contactName: customers.contactName,
          email: customers.email,
          phone: customers.phone,
          status: customers.status,
          createdAt: customers.createdAt,
        })
        .from(customers)
        .where(where)
        .orderBy(desc(customers.createdAt), desc(customers.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize);
      const [total] = await tx.select({ value: count() }).from(customers).where(where);
      return { items, total: total?.value ?? 0 };
    });
  }

  async saveStatusChange(actor: Actor, customer: Customer, expectedStatus: CustomerStatus): Promise<boolean> {
    const updated = await withUserContext(this.db, actor, (tx) =>
      tx
        .update(customers)
        .set({
          status: customer.status,
          priceListId: customer.priceListId,
          approvedAt: customer.approvedAt,
          approvedByUserId: customer.approvedByUserId,
          rejectedAt: customer.rejectedAt,
          rejectedByUserId: customer.rejectedByUserId,
          rejectionReason: customer.rejectionReason,
          deactivatedAt: customer.deactivatedAt,
          updatedAt: new Date(),
        })
        // Optimistic check: only apply if nobody changed the status meanwhile.
        .where(and(eq(customers.id, customer.id), eq(customers.status, expectedStatus)))
        .returning({ id: customers.id }),
    );
    return updated.length === 1;
  }

  async saveDetails(actor: Actor, customer: Customer): Promise<Result<void, AppError>> {
    try {
      await withUserContext(this.db, actor, async (tx) => {
        const updated = await tx
          .update(customers)
          .set({
            businessName: customer.businessName,
            taxId: customer.taxId,
            businessType: customer.businessType,
            contactName: customer.contactName,
            email: customer.email,
            phone: customer.phone,
            billingAddressLine: customer.billingAddress.line,
            billingCity: customer.billingAddress.city,
            billingPostalCode: customer.billingAddress.postalCode,
            billingProvince: customer.billingAddress.province,
            estimatedOrderVolume: customer.estimatedOrderVolume,
            notes: customer.notes,
            priceListId: customer.priceListId,
            updatedAt: new Date(),
          })
          .where(eq(customers.id, customer.id))
          .returning({ id: customers.id });
        if (updated.length !== 1) throw new InfrastructureError("Customer update affected no row");
        await this.updateDefaultAddress(tx, customer.id, customer.deliveryAddress);
      });
      return ok(undefined);
    } catch (error) {
      if (isUniqueViolation(error, TAX_ID_CONSTRAINT)) {
        return err(conflictError("TAX_ID_ALREADY_REGISTERED", "A customer with this tax id already exists"));
      }
      throw error;
    }
  }

  async saveProfile(actor: Actor, customerId: string, profile: CustomerProfileUpdate): Promise<void> {
    await withUserContext(this.db, actor, async (tx) => {
      const updated = await tx
        .update(customers)
        .set({ contactName: profile.contactName, phone: profile.phone, updatedAt: new Date() })
        .where(eq(customers.id, customerId))
        .returning({ id: customers.id });
      if (updated.length !== 1) throw new InfrastructureError("Customer profile update affected no row");
      await this.updateDefaultAddress(tx, customerId, profile.deliveryAddress);
    });
  }

  async findLinkForUser(actor: Actor): Promise<CustomerLink | null> {
    const rows = await withUserContext(this.db, actor, (tx) =>
      tx
        .select({ id: customers.id, status: customers.status, businessName: customers.businessName })
        .from(customerUsers)
        .innerJoin(customers, eq(customers.id, customerUsers.customerId))
        .where(eq(customerUsers.userId, actor.userId)),
    );
    return rows[0] ?? null;
  }

  async countByPriceList(actor: Actor): Promise<ReadonlyMap<string, number>> {
    const rows = await withUserContext(this.db, actor, (tx) =>
      tx
        .select({ priceListId: customers.priceListId, value: count() })
        .from(customers)
        .where(isNotNull(customers.priceListId))
        .groupBy(customers.priceListId),
    );
    return new Map(rows.flatMap((row) => (row.priceListId ? [[row.priceListId, row.value] as const] : [])));
  }

  async activeIds(actor: Actor): Promise<readonly string[]> {
    const rows = await withUserContext(this.db, actor, (tx) => tx.select({ id: customers.id }).from(customers).where(eq(customers.status, "ACTIVE")));
    return rows.map((row) => row.id);
  }

  private async updateDefaultAddress(tx: DatabaseTransaction, customerId: string, address: DeliveryAddress): Promise<void> {
    const updated = await tx
      .update(customerDeliveryAddresses)
      .set({ ...deliveryAddressValues(address), updatedAt: new Date() })
      .where(and(eq(customerDeliveryAddresses.customerId, customerId), eq(customerDeliveryAddresses.isDefault, true)))
      .returning({ id: customerDeliveryAddresses.id });
    if (updated.length === 0) {
      await tx.insert(customerDeliveryAddresses).values({ customerId, isDefault: true, ...deliveryAddressValues(address) });
    }
  }
}
