import { requireAdmin, type Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import { notFoundError, type AppError } from "@/shared/kernel/errors";
import { LocalDate, zonedNow } from "@/shared/kernel/local-date";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { calculateTaxTotals, VatRate, type VatBreakdownEntry } from "@/shared/kernel/vat";
import { consolidate, preparationStatuses, type ConsolidatedFormat } from "../domain/consolidation";
import { nextStatuses, type OrderStatus } from "../domain/order-status";
import { adminOrderListSchema, consolidationSchema } from "./inputs";
import type { AdminOrderPage, OrderDetail, OrderRepository, RouteCustomerSource } from "./ports";
import { fieldError, isUuid } from "./shared";

export const ADMIN_ORDER_PAGE_SIZE = 25;

export interface AdminOrderView extends OrderDetail {
  readonly breakdown: readonly VatBreakdownEntry[];
  /** Status changes the admin may perform now (ADR-0010). */
  readonly nextStatuses: readonly OrderStatus[];
}

export interface ConsolidationView {
  readonly date: LocalDate;
  readonly includePending: boolean;
  readonly statuses: readonly OrderStatus[];
  readonly lines: readonly ConsolidatedFormat[];
}

/** Parses an optional ISO date, reporting problems on `field`. */
function optionalDate(raw: string | undefined, field: string): Result<LocalDate | undefined, AppError> {
  if (raw === undefined) return ok(undefined);
  const date = LocalDate.parse(raw);
  return date.ok ? date : fieldError(field, date.error);
}

/** The VAT breakdown is derived from the item snapshots, so it never changes. */
export function breakdownOf(order: OrderDetail): readonly VatBreakdownEntry[] {
  const taxable = order.items.flatMap((item) => {
    const rate = VatRate.fromBasisPoints(item.vatRateBp);
    return rate.ok ? [{ net: item.lineNet, vatRate: rate.value }] : [];
  });
  return calculateTaxTotals(taxable).breakdown;
}

export function makeListOrders(deps: { readonly orders: OrderRepository; readonly routes: RouteCustomerSource }) {
  return async (session: Session | null, input: unknown): Promise<Result<AdminOrderPage, AppError>> => {
    const actor = requireAdmin(session);
    if (!actor.ok) return actor;
    const parsed = parseInput(adminOrderListSchema, input ?? {});
    if (!parsed.ok) return parsed;
    const { status, search, route, page } = parsed.value;
    const date = optionalDate(parsed.value.date, "date");
    if (!date.ok) return date;
    // An unknown route matches no customer instead of being ignored.
    const customerIds = route ? ((await deps.routes.customerIdsOfRoute(actor.value, route)) ?? []) : undefined;
    return ok(
      await deps.orders.listForAdmin(actor.value, {
        status,
        deliveryDate: date.value,
        search,
        customerIds,
        page,
        pageSize: ADMIN_ORDER_PAGE_SIZE,
      }),
    );
  };
}

export function makeGetOrderForAdmin(deps: { readonly orders: OrderRepository }) {
  return async (session: Session | null, orderId: string): Promise<Result<AdminOrderView, AppError>> => {
    const actor = requireAdmin(session);
    if (!actor.ok) return actor;
    const order = isUuid(orderId) ? await deps.orders.findById(actor.value, orderId) : null;
    if (!order) return err(notFoundError("ORDER_NOT_FOUND", "Order not found"));
    return ok({ ...order, breakdown: breakdownOf(order), nextStatuses: nextStatuses(order.status, "ADMIN") });
  };
}

/** What to prepare for a delivery day, per product format (ADR-0008, ADR-0010). */
export function makeGetConsolidation(deps: { readonly orders: OrderRepository; readonly clock: Clock; readonly timeZone: string }) {
  return async (session: Session | null, input: unknown): Promise<Result<ConsolidationView, AppError>> => {
    const actor = requireAdmin(session);
    if (!actor.ok) return actor;
    const parsed = parseInput(consolidationSchema, input ?? {});
    if (!parsed.ok) return parsed;
    const chosen = optionalDate(parsed.value.date, "date");
    if (!chosen.ok) return chosen;
    const date = chosen.value ?? zonedNow(deps.clock.now(), deps.timeZone).date;
    const statuses = preparationStatuses(parsed.value.includePending);
    const rows = await deps.orders.consolidationRows(actor.value, { date, statuses });
    return ok({ date, includePending: parsed.value.includePending, statuses, lines: consolidate(rows) });
  };
}
