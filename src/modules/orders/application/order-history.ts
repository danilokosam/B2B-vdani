import { requireActiveCustomer, requireAdmin, type Session } from "@/modules/identity";
import { z } from "zod";
import type { Clock } from "@/shared/kernel/clock";
import { notFoundError, type AppError } from "@/shared/kernel/errors";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { calculateTaxTotals, VatRate, type VatBreakdownEntry } from "@/shared/kernel/vat";
import { addToCartQuantity, MAX_CART_LINES } from "../domain/cart";
import { checkStatusTransition, isCustomerNotified, ORDER_STATUSES, type StatusChangeRole } from "../domain/order-status";
import { orderListSchema, statusReasonSchema } from "./inputs";
import type { CartLine, CartRepository, OrderableFormatSource, OrderDetail, OrderingPriceSource, OrderNotifier, OrderPage, OrderRepository } from "./ports";
import { isUuid } from "./shared";

export const ORDER_PAGE_SIZE = 20;

export interface OrderView extends OrderDetail {
  readonly breakdown: readonly VatBreakdownEntry[];
  readonly canCancel: boolean;
}

const orderNotFound = () => err(notFoundError("ORDER_NOT_FOUND", "Order not found"));

/** Loads an order only if it belongs to the customer; other customers get the same "not found". */
async function findOwnOrder(orders: OrderRepository, actor: { userId: string; customerId: string }, orderId: string) {
  if (!isUuid(orderId)) return null;
  const order = await orders.findById(actor, orderId);
  return order && order.customerId === actor.customerId ? order : null;
}

export function makeListMyOrders(deps: { readonly orders: OrderRepository }) {
  return async (session: Session | null, input: unknown): Promise<Result<OrderPage, AppError>> => {
    const actor = requireActiveCustomer(session);
    if (!actor.ok) return actor;
    const parsed = orderListSchema.safeParse(input ?? {});
    const page = parsed.success ? parsed.data.page : 1;
    return ok(await deps.orders.listForCustomer(actor.value, actor.value.customerId, { page, pageSize: ORDER_PAGE_SIZE }));
  };
}

export function makeGetMyOrder(deps: { readonly orders: OrderRepository }) {
  return async (session: Session | null, orderId: string): Promise<Result<OrderView, AppError>> => {
    const actor = requireActiveCustomer(session);
    if (!actor.ok) return actor;
    const order = await findOwnOrder(deps.orders, actor.value, orderId);
    if (!order) return orderNotFound();
    // The breakdown is derived from the item snapshots, so it never changes.
    const taxable = order.items.flatMap((item) => {
      const rate = VatRate.fromBasisPoints(item.vatRateBp);
      return rate.ok ? [{ net: item.lineNet, vatRate: rate.value }] : [];
    });
    return ok({
      ...order,
      breakdown: calculateTaxTotals(taxable).breakdown,
      canCancel: checkStatusTransition({ from: order.status, to: "CANCELLED", role: "CUSTOMER" }).ok,
    });
  };
}

async function applyStatusChange(
  deps: { readonly orders: OrderRepository; readonly clock: Clock },
  actor: { userId: string },
  order: OrderDetail,
  change: { to: (typeof ORDER_STATUSES)[number]; role: StatusChangeRole; reason: string | null },
): Promise<Result<void, AppError>> {
  const allowed = checkStatusTransition({ from: order.status, to: change.to, role: change.role, reason: change.reason });
  if (!allowed.ok) return allowed;
  return deps.orders.changeStatus(actor, {
    orderId: order.id,
    from: order.status,
    to: change.to,
    userId: actor.userId,
    role: change.role,
    reason: change.reason,
    at: deps.clock.now(),
  });
}

/** ADR-0010: a customer may cancel their own order while it is PENDING. */
export function makeCancelMyOrder(deps: { readonly orders: OrderRepository; readonly clock: Clock }) {
  return async (session: Session | null, orderId: string, input: unknown): Promise<Result<void, AppError>> => {
    const actor = requireActiveCustomer(session);
    if (!actor.ok) return actor;
    const parsed = parseInput(statusReasonSchema, input ?? {});
    if (!parsed.ok) return parsed;
    const order = await findOwnOrder(deps.orders, actor.value, orderId);
    if (!order) return orderNotFound();
    return applyStatusChange(deps, actor.value, order, { to: "CANCELLED", role: "CUSTOMER", reason: parsed.value.reason });
  };
}

const statusChangeSchema = statusReasonSchema.extend({ to: z.enum(ORDER_STATUSES, { error: "invalid_option" }) });

/** Admin status changes (UI in Milestone 4). */
export function makeChangeOrderStatus(deps: { readonly orders: OrderRepository; readonly clock: Clock; readonly notifier: OrderNotifier }) {
  return async (session: Session | null, orderId: string, input: unknown): Promise<Result<void, AppError>> => {
    const actor = requireAdmin(session);
    if (!actor.ok) return actor;
    const parsed = parseInput(statusChangeSchema, input);
    if (!parsed.ok) return parsed;
    const order = isUuid(orderId) ? await deps.orders.findById(actor.value, orderId) : null;
    if (!order) return orderNotFound();
    const changed = await applyStatusChange(deps, actor.value, order, { to: parsed.value.to, role: "ADMIN", reason: parsed.value.reason });
    const to = parsed.value.to;
    if (changed.ok && isCustomerNotified(to)) {
      await deps.notifier.orderStatusChanged(actor.value, {
        orderId: order.id,
        orderNumber: order.orderNumber,
        customerId: order.customerId,
        businessName: order.customerBusinessName,
        deliveryDate: order.requestedDeliveryDate.toString(),
        total: order.total.toDecimalString(),
        status: to,
        reason: parsed.value.reason,
      });
    }
    return changed;
  };
}

/**
 * Adds a past order's products and quantities to the cart (ADR-0009: never
 * its prices). Quantities are summed with what is already in the cart; items
 * that can no longer be ordered are skipped and reported by name.
 */
export function makeRepeatOrder(deps: {
  readonly orders: OrderRepository;
  readonly carts: CartRepository;
  readonly formats: OrderableFormatSource;
  readonly prices: OrderingPriceSource;
}) {
  return async (session: Session | null, orderId: string): Promise<Result<{ added: number; skipped: readonly string[] }, AppError>> => {
    const actor = requireActiveCustomer(session);
    if (!actor.ok) return actor;
    const order = await findOwnOrder(deps.orders, actor.value, orderId);
    if (!order) return orderNotFound();

    const ids = order.items.map((item) => item.formatId);
    const [cart, formats, prices] = await Promise.all([
      deps.carts.find(actor.value, actor.value.customerId),
      deps.formats.findOrderableFormats(actor.value, ids),
      deps.prices.netPricesForCurrentCustomer(actor.value, ids),
    ]);
    const quantities = new Map(cart.lines.map((line) => [line.formatId, line.quantityMilli]));
    const lines: CartLine[] = [];
    const skipped: string[] = [];
    for (const item of order.items) {
      const format = formats.get(item.formatId);
      const existing = quantities.get(item.formatId) ?? null;
      const roomForLine = existing !== null || quantities.size < MAX_CART_LINES;
      const total =
        format && format.orderable && prices.has(item.formatId) && roomForLine
          ? addToCartQuantity({
              rule: { unit: format.unit, decimals: format.decimals, minimumMilli: format.minimumMilli, stepMilli: format.stepMilli },
              existingMilli: existing,
              add: String(item.quantityMilli / 1000),
            })
          : null;
      if (!total?.ok) {
        skipped.push(`${item.productName} · ${item.formatName}`);
        continue;
      }
      quantities.set(item.formatId, total.value.milli);
      lines.push({ formatId: item.formatId, quantityMilli: total.value.milli });
    }
    if (lines.length > 0) await deps.carts.saveLines(actor.value, actor.value.customerId, lines);
    return ok({ added: lines.length, skipped });
  };
}

export function makeListCustomerOrders(deps: { readonly orders: OrderRepository }) {
  return async (session: Session | null, customerId: string, input: unknown): Promise<Result<OrderPage, AppError>> => {
    const actor = requireAdmin(session);
    if (!actor.ok) return actor;
    if (!isUuid(customerId)) return ok({ items: [], total: 0 });
    const parsed = orderListSchema.safeParse(input ?? {});
    const page = parsed.success ? parsed.data.page : 1;
    return ok(await deps.orders.listForCustomer(actor.value, customerId, { page, pageSize: ORDER_PAGE_SIZE }));
  };
}
