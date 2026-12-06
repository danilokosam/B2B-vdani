import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Database } from "@/shared/infrastructure/db/client";
import { DrizzleCustomerRepository } from "@/modules/customers/infrastructure/drizzle-customer-repository";
import { DrizzleUserRepository } from "@/modules/identity/infrastructure/drizzle-user-repository";

const NIF_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

/** Random but valid NIF, so parallel runs never collide on the unique tax id. */
export function randomNif(): string {
  const digits = String(Math.floor(Math.random() * 100_000_000)).padStart(8, "0");
  return digits + NIF_LETTERS[Number(digits) % 23];
}

export const uniqueEmail = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8)}@test.local`;

/**
 * Tracks everything a test file creates so it can be removed afterwards.
 * Deleting auth users cascades to app_users and customer_users.
 */
export class TestData {
  private readonly userIds: string[] = [];
  private readonly customerIds: string[] = [];
  private readonly productIds: string[] = [];
  private readonly priceListIds: string[] = [];
  private readonly routeIds: string[] = [];

  constructor(private readonly db: Database) {}

  /** Inserts a minimal Supabase Auth user (tests bypass the Auth API on purpose). */
  async authUser(email = uniqueEmail("user")): Promise<string> {
    const id = randomUUID();
    await this.db.execute(sql`
      insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
      values (${id}, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', ${email}, now(), now())`);
    this.userIds.push(id);
    return id;
  }

  async admin(): Promise<string> {
    const email = uniqueEmail("admin");
    const id = await this.authUser(email);
    await new DrizzleUserRepository(this.db).create({ id, email, fullName: "Test Admin", role: "ADMIN" });
    return id;
  }

  /** A registered customer (PENDING_APPROVAL) with its login. */
  async customer(overrides: { businessName?: string } = {}): Promise<{ customerId: string; userId: string; taxId: string }> {
    const email = uniqueEmail("customer");
    const userId = await this.authUser(email);
    await new DrizzleUserRepository(this.db).create({ id: userId, email, fullName: "Test Contact", role: "CUSTOMER" });
    const taxId = randomNif();
    const { customerId } = await new DrizzleCustomerRepository(this.db).createRegistration({
      userId,
      businessName: overrides.businessName ?? `Negocio ${randomUUID().slice(0, 6)}`,
      taxId,
      businessType: "RESTAURANT",
      contactName: "Test Contact",
      email,
      phone: "+34 600 000 000",
      billingAddress: { line: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid" },
      deliveryAddress: { line: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid", instructions: null },
      estimatedOrderVolume: null,
    });
    this.customerIds.push(customerId);
    return { customerId, userId, taxId };
  }

  /** A customer approved with the given price list (status set directly: tests bypass use cases). */
  async activeCustomer(priceListId: string): Promise<{ customerId: string; userId: string; taxId: string }> {
    const customer = await this.customer();
    await this.setCustomerStatus(customer.customerId, "ACTIVE", priceListId);
    return customer;
  }

  async setCustomerStatus(customerId: string, status: "ACTIVE" | "DEACTIVATED" | "PENDING_APPROVAL", priceListId?: string): Promise<void> {
    await this.db.execute(sql`
      update public.customers
      set status = ${status}, price_list_id = coalesce(${priceListId ?? null}::uuid, price_list_id)
      where id = ${customerId}`);
  }

  async priceList(name = `Tarifa ${randomUUID().slice(0, 8)}`): Promise<string> {
    const rows = (await this.db.execute(
      sql`insert into public.price_lists (name) values (${name}) returning id`,
    )) as unknown as { id: string }[];
    const id = rows[0]?.id;
    if (!id) throw new Error("price list insert failed");
    this.priceListIds.push(id);
    return id;
  }

  async product(overrides: { name?: string; archived?: boolean; available?: boolean } = {}): Promise<string> {
    const sku = `T-${randomUUID().slice(0, 12).toUpperCase()}`;
    const rows = (await this.db.execute(sql`
      insert into public.products (sku, name, vat_rate_bp, is_available, archived_at)
      values (${sku}, ${overrides.name ?? `Producto ${sku}`}, 1000, ${overrides.available ?? true},
              ${overrides.archived ? sql`now()` : sql`null`})
      returning id`)) as unknown as { id: string }[];
    const id = rows[0]?.id;
    if (!id) throw new Error("product insert failed");
    this.productIds.push(id);
    return id;
  }

  async format(productId: string, overrides: { name?: string; archived?: boolean } = {}): Promise<string> {
    const rows = (await this.db.execute(sql`
      insert into public.product_formats (product_id, name, unit, decimals, min_quantity_milli, step_milli, archived_at)
      values (${productId}, ${overrides.name ?? "Paquete"}, 'PACKAGE', 0, 1000, 1000,
              ${overrides.archived ? sql`now()` : sql`null`})
      returning id`)) as unknown as { id: string }[];
    const id = rows[0]?.id;
    if (!id) throw new Error("format insert failed");
    return id;
  }

  async price(priceListId: string, formatId: string, cents: number): Promise<void> {
    await this.db.execute(sql`
      insert into public.price_list_items (price_list_id, product_format_id, unit_price_cents)
      values (${priceListId}, ${formatId}, ${cents})`);
  }

  async image(productId: string): Promise<string> {
    const rows = (await this.db.execute(sql`
      insert into public.product_images (product_id, storage_key, content_type)
      values (${productId}, ${`test/${randomUUID()}`}, 'image/png') returning id`)) as unknown as { id: string }[];
    const id = rows[0]?.id;
    if (!id) throw new Error("image insert failed");
    return id;
  }

  async defaultPriceListId(): Promise<string> {
    const rows = (await this.db.execute(sql`select id from public.price_lists where name = 'Tarifa general'`)) as unknown as {
      id: string;
    }[];
    const id = rows[0]?.id;
    if (!id) throw new Error("Default price list missing: run `pnpm db:reset`");
    return id;
  }

  /**
   * An order inserted directly (privileged), with one item, as if placed by
   * `userId`. The number uses a random sequence so parallel files never clash.
   */
  async order(
    customer: { customerId: string; userId: string },
    item: { productId: string; formatId: string },
    overrides: { status?: string; year?: number; deliveryDate?: string; businessName?: string } = {},
  ): Promise<string> {
    const number = `PED-${overrides.year ?? 2099}-${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`;
    const rows = (await this.db.execute(sql`
      insert into public.orders (order_number, customer_id, placed_by_user_id, status, requested_delivery_date,
        customer_business_name, customer_tax_id, delivery_address_line, delivery_city, delivery_postal_code,
        delivery_province, tax_base_cents, vat_total_cents, total_cents)
      values (${number}, ${customer.customerId}, ${customer.userId}, ${overrides.status ?? "PENDING"}, ${overrides.deliveryDate ?? "2099-01-05"},
        ${overrides.businessName ?? "Cliente test"}, 'B12345674', 'Calle 1', 'Madrid', '28001', 'Madrid', 1000, 100, 1100)
      returning id`)) as unknown as { id: string }[];
    const id = rows[0]?.id;
    if (!id) throw new Error("order insert failed");
    await this.db.execute(sql`
      insert into public.order_items (order_id, product_id, product_format_id, product_name, sku, format_name, unit,
        decimals, quantity_milli, unit_price_cents, vat_rate_bp, line_net_cents, position)
      values (${id}, ${item.productId}, ${item.formatId}, 'Producto', 'SKU', 'Paquete', 'PACKAGE', 0, 1000, 1000, 1000, 1000, 1)`);
    await this.db.execute(sql`
      insert into public.order_status_history (order_id, from_status, to_status, changed_by_user_id, changed_by_role)
      values (${id}, null, 'PENDING', ${customer.userId}, 'CUSTOMER')`);
    return id;
  }

  /** Registers rows created by code under test (e.g. repositories) for cleanup. */
  trackProduct(id: string): void {
    this.productIds.push(id);
  }

  trackPriceList(id: string): void {
    this.priceListIds.push(id);
  }

  trackRoute(id: string): void {
    this.routeIds.push(id);
  }

  async cleanup(): Promise<void> {
    if (this.customerIds.length > 0) {
      // Delivery notes restrict deletes of orders (lines cascade); orders restrict
      // deletes of customers, products and users; items and history cascade.
      await this.db.execute(sql`
        delete from public.delivery_notes where order_id in (select id from public.orders where customer_id in ${this.customerIds})`);
      await this.db.execute(sql`delete from public.orders where customer_id in ${this.customerIds}`);
      await this.db.execute(sql`delete from public.customers where id in ${this.customerIds}`);
    }
    if (this.priceListIds.length > 0) {
      await this.db.execute(sql`delete from public.price_list_items where price_list_id in ${this.priceListIds}`);
    }
    if (this.productIds.length > 0) {
      await this.db.execute(sql`
        delete from public.price_list_items where product_format_id in
          (select id from public.product_formats where product_id in ${this.productIds})`);
      await this.db.execute(sql`delete from public.product_formats where product_id in ${this.productIds}`);
      await this.db.execute(sql`delete from public.products where id in ${this.productIds}`);
    }
    if (this.priceListIds.length > 0) {
      await this.db.execute(sql`delete from public.price_lists where id in ${this.priceListIds}`);
    }
    if (this.routeIds.length > 0) {
      await this.db.execute(sql`delete from public.delivery_routes where id in ${this.routeIds}`);
    }
    if (this.userIds.length > 0) {
      await this.db.execute(sql`delete from auth.users where id in ${this.userIds}`);
    }
  }
}
