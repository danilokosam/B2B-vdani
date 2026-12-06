import { and, asc, count, desc, eq, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import type { Database } from "@/shared/infrastructure/db/client";
import { likePattern } from "@/shared/infrastructure/db/like";
import { withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import { conflictError, InfrastructureError, type AppError } from "@/shared/kernel/errors";
import { LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import { err, ok, type Result } from "@/shared/kernel/result";
import type {
  AdminOrderFilter,
  AdminOrderPage,
  DeliveryDayOrder,
  NewOrder,
  OrderDetail,
  OrderPage,
  OrderRepository,
  OrderSummary,
  StatusChange,
} from "../application/ports";
import type { ConsolidationRow } from "../domain/consolidation";
import type { OrderStatus } from "../domain/order-status";
import { formatOrderNumber } from "../domain/order";
import { cartItems, carts, orderItems, orders, orderStatusHistory } from "./persistence/orders.schema";

const ORDER_SERIES = "PED";

function toLocalDate(value: string): LocalDate {
  const parsed = LocalDate.parse(value);
  if (!parsed.ok) throw new InfrastructureError("Unexpected date value from the database");
  return parsed.value;
}

// Hand-qualified: Drizzle leaves columns unqualified inside raw subqueries.
const itemCount = sql<number>`(select count(*)::int from public.order_items i where i.order_id = "orders"."id")`;

const summaryColumns = {
  id: orders.id,
  orderNumber: orders.orderNumber,
  status: orders.status,
  placedAt: orders.placedAt,
  requestedDeliveryDate: orders.requestedDeliveryDate,
  totalCents: orders.totalCents,
  itemCount,
};

type SummaryRow = { id: string; orderNumber: string; status: OrderSummary["status"]; placedAt: Date; requestedDeliveryDate: string; totalCents: bigint; itemCount: number };

const toSummary = (row: SummaryRow): OrderSummary => ({
  id: row.id,
  orderNumber: row.orderNumber,
  status: row.status,
  placedAt: row.placedAt,
  requestedDeliveryDate: toLocalDate(row.requestedDeliveryDate),
  total: Money.fromCents(row.totalCents),
  itemCount: Number(row.itemCount),
});

export class DrizzleOrderRepository implements OrderRepository {
  constructor(private readonly db: Database) {}

  async place(actor: Actor, order: NewOrder): Promise<Result<{ orderId: string; orderNumber: string }, AppError>> {
    return withUserContext(this.db, actor, async (tx) => {
      // Optimistic check first: a stale or repeated submission writes nothing.
      const claimed = await tx
        .update(carts)
        .set({ version: sql`${carts.version} + 1`, updatedAt: new Date() })
        .where(and(eq(carts.customerId, order.customerId), eq(carts.version, order.cartVersion)))
        .returning({ version: carts.version });
      if (claimed.length === 0) return err(conflictError("CART_CHANGED", "The cart changed since it was priced"));

      const numbered = (await tx.execute(sql`select app.next_document_number(${ORDER_SERIES}, ${order.numberYear}) as value`)) as unknown as {
        value: string | number;
      }[];
      const sequence = Number(numbered[0]?.value);
      if (!Number.isSafeInteger(sequence)) throw new InfrastructureError("Order number could not be assigned");
      const orderNumber = formatOrderNumber(order.numberYear, sequence);

      const [inserted] = await tx
        .insert(orders)
        .values({
          orderNumber,
          customerId: order.customerId,
          placedByUserId: order.placedByUserId,
          status: "PENDING",
          requestedDeliveryDate: order.requestedDeliveryDate.toString(),
          priceListId: order.priceListId,
          customerBusinessName: order.customerBusinessName,
          customerTaxId: order.customerTaxId,
          deliveryAddressLine: order.deliveryAddress.addressLine,
          deliveryCity: order.deliveryAddress.city,
          deliveryPostalCode: order.deliveryAddress.postalCode,
          deliveryProvince: order.deliveryAddress.province,
          deliveryInstructions: order.deliveryAddress.instructions,
          notes: order.notes,
          taxBaseCents: order.taxBase.cents,
          vatTotalCents: order.vatTotal.cents,
          totalCents: order.total.cents,
          placedAt: order.placedAt,
          updatedAt: order.placedAt,
        })
        .returning({ id: orders.id });
      if (!inserted) throw new InfrastructureError("Order insert returned no row");

      await tx.insert(orderItems).values(
        order.items.map((item, index) => ({
          orderId: inserted.id,
          productId: item.productId,
          productFormatId: item.formatId,
          productName: item.productName,
          sku: item.sku,
          formatName: item.formatName,
          unit: item.unit,
          decimals: item.decimals,
          nominalWeightMilli: item.nominalWeightMilli,
          quantityMilli: item.quantityMilli,
          unitPriceCents: item.unitPrice.cents,
          vatRateBp: item.vatRateBp,
          lineNetCents: item.lineNet.cents,
          position: index + 1,
        })),
      );
      await tx.insert(orderStatusHistory).values({
        orderId: inserted.id,
        fromStatus: null,
        toStatus: "PENDING",
        changedByUserId: order.placedByUserId,
        changedByRole: "CUSTOMER",
        changedAt: order.placedAt,
      });
      await tx.delete(cartItems).where(eq(cartItems.customerId, order.customerId));
      return ok({ orderId: inserted.id, orderNumber });
    });
  }

  async listForCustomer(actor: Actor, customerId: string, page: { page: number; pageSize: number }): Promise<OrderPage> {
    return withUserContext(this.db, actor, async (tx) => {
      const rows = await tx
        .select(summaryColumns)
        .from(orders)
        .where(eq(orders.customerId, customerId))
        .orderBy(desc(orders.placedAt), desc(orders.orderNumber))
        .limit(page.pageSize)
        .offset((page.page - 1) * page.pageSize);
      const [total] = await tx.select({ value: count() }).from(orders).where(eq(orders.customerId, customerId));
      return { items: rows.map(toSummary), total: total?.value ?? 0 };
    });
  }

  async findById(actor: Actor, orderId: string): Promise<OrderDetail | null> {
    return withUserContext(this.db, actor, async (tx) => {
      const [row] = await tx.select().from(orders).where(eq(orders.id, orderId));
      if (!row) return null;
      const [items, history] = await Promise.all([
        tx.select().from(orderItems).where(eq(orderItems.orderId, orderId)).orderBy(asc(orderItems.position)),
        tx.select().from(orderStatusHistory).where(eq(orderStatusHistory.orderId, orderId)).orderBy(asc(orderStatusHistory.changedAt), asc(orderStatusHistory.id)),
      ]);
      return {
        id: row.id,
        orderNumber: row.orderNumber,
        status: row.status,
        placedAt: row.placedAt,
        requestedDeliveryDate: toLocalDate(row.requestedDeliveryDate),
        total: Money.fromCents(row.totalCents),
        itemCount: items.length,
        customerId: row.customerId,
        customerBusinessName: row.customerBusinessName,
        customerTaxId: row.customerTaxId,
        deliveryAddress: {
          addressLine: row.deliveryAddressLine,
          city: row.deliveryCity,
          postalCode: row.deliveryPostalCode,
          province: row.deliveryProvince,
          instructions: row.deliveryInstructions,
        },
        notes: row.notes,
        taxBase: Money.fromCents(row.taxBaseCents),
        vatTotal: Money.fromCents(row.vatTotalCents),
        items: items.map((item) => ({
          id: item.id,
          productId: item.productId,
          formatId: item.productFormatId,
          productName: item.productName,
          sku: item.sku,
          formatName: item.formatName,
          unit: item.unit,
          decimals: item.decimals,
          nominalWeightMilli: item.nominalWeightMilli,
          quantityMilli: item.quantityMilli,
          unitPrice: Money.fromCents(item.unitPriceCents),
          vatRateBp: item.vatRateBp,
          lineNet: Money.fromCents(item.lineNetCents),
        })),
        history: history.map((entry) => ({
          fromStatus: entry.fromStatus,
          toStatus: entry.toStatus,
          changedByRole: entry.changedByRole === "ADMIN" ? "ADMIN" : "CUSTOMER",
          reason: entry.reason,
          changedAt: entry.changedAt,
        })),
      };
    });
  }

  async changeStatus(actor: Actor, change: StatusChange): Promise<Result<void, AppError>> {
    return withUserContext(this.db, actor, async (tx) => {
      const updated = await tx
        .update(orders)
        .set({ status: change.to, updatedAt: change.at })
        .where(and(eq(orders.id, change.orderId), eq(orders.status, change.from)))
        .returning({ id: orders.id });
      if (updated.length === 0) return err(conflictError("ORDER_STATUS_CHANGED", "The order status changed meanwhile"));
      await tx.insert(orderStatusHistory).values({
        orderId: change.orderId,
        fromStatus: change.from,
        toStatus: change.to,
        changedByUserId: change.userId,
        changedByRole: change.role,
        reason: change.reason,
        changedAt: change.at,
      });
      return ok(undefined);
    });
  }

  async listForAdmin(actor: Actor, filter: AdminOrderFilter): Promise<AdminOrderPage> {
    if (filter.customerIds?.length === 0) return { items: [], total: 0 };
    const conditions: SQL[] = [];
    if (filter.status) conditions.push(eq(orders.status, filter.status));
    if (filter.deliveryDate) conditions.push(eq(orders.requestedDeliveryDate, filter.deliveryDate.toString()));
    if (filter.customerIds) conditions.push(inArray(orders.customerId, [...filter.customerIds]));
    if (filter.search) {
      const match = or(ilike(orders.customerBusinessName, likePattern(filter.search)), ilike(orders.orderNumber, likePattern(filter.search)));
      if (match) conditions.push(match);
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;
    return withUserContext(this.db, actor, async (tx) => {
      const rows = await tx
        .select({ ...summaryColumns, customerId: orders.customerId, customerBusinessName: orders.customerBusinessName })
        .from(orders)
        .where(where)
        .orderBy(desc(orders.requestedDeliveryDate), desc(orders.placedAt), desc(orders.orderNumber))
        .limit(filter.pageSize)
        .offset((filter.page - 1) * filter.pageSize);
      const [total] = await tx.select({ value: count() }).from(orders).where(where);
      return {
        items: rows.map((row) => ({ ...toSummary(row), customerId: row.customerId, customerBusinessName: row.customerBusinessName })),
        total: total?.value ?? 0,
      };
    });
  }

  async consolidationRows(actor: Actor, query: { readonly date: LocalDate; readonly statuses: readonly OrderStatus[] }): Promise<readonly ConsolidationRow[]> {
    if (query.statuses.length === 0) return [];
    return withUserContext(this.db, actor, (tx) =>
      tx
        .select({
          orderId: orders.id,
          orderNumber: orders.orderNumber,
          customerBusinessName: orders.customerBusinessName,
          status: orders.status,
          formatId: orderItems.productFormatId,
          productName: orderItems.productName,
          sku: orderItems.sku,
          formatName: orderItems.formatName,
          unit: orderItems.unit,
          decimals: orderItems.decimals,
          quantityMilli: orderItems.quantityMilli,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .where(and(eq(orders.requestedDeliveryDate, query.date.toString()), inArray(orders.status, [...query.statuses])))
        // Newest orders first, so each format is named as it was most recently sold.
        .orderBy(desc(orders.placedAt), asc(orderItems.position)),
    );
  }

  async listForDeliveryDate(actor: Actor, date: LocalDate): Promise<readonly DeliveryDayOrder[]> {
    return withUserContext(this.db, actor, async (tx) => {
      const rows = await tx
        .select({
          ...summaryColumns,
          customerId: orders.customerId,
          customerBusinessName: orders.customerBusinessName,
          addressLine: orders.deliveryAddressLine,
          city: orders.deliveryCity,
          postalCode: orders.deliveryPostalCode,
          province: orders.deliveryProvince,
          instructions: orders.deliveryInstructions,
        })
        .from(orders)
        .where(and(eq(orders.requestedDeliveryDate, date.toString()), ne(orders.status, "CANCELLED")))
        .orderBy(asc(orders.customerBusinessName), asc(orders.orderNumber));
      return rows.map((row) => ({
        id: row.id,
        orderNumber: row.orderNumber,
        status: row.status,
        customerId: row.customerId,
        customerBusinessName: row.customerBusinessName,
        deliveryAddress: { addressLine: row.addressLine, city: row.city, postalCode: row.postalCode, province: row.province, instructions: row.instructions },
        itemCount: Number(row.itemCount),
        total: Money.fromCents(row.totalCents),
      }));
    });
  }
}
