import type { Actor } from "@/shared/kernel/actor";
import { conflictError, type AppError } from "@/shared/kernel/errors";
import type { LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { ConsolidationRow } from "../../domain/consolidation";
import type { OrderableFormat } from "../../domain/order";
import type { OrderStatus } from "../../domain/order-status";
import type { WeekTotal } from "../../domain/statistics";
import { formatOrderNumber } from "../../domain/order";
import type {
  ActiveCustomerSource,
  AdminOrderFilter,
  AdminOrderPage,
  BlackoutDate,
  Cart,
  CartLine,
  CartRepository,
  CustomerLastOrder,
  CustomerTotal,
  DateRange,
  DeliverySettings,
  DeliverySettingsRepository,
  DeliveryDayOrder,
  FormatTotal,
  NewOrder,
  OrderableFormatSource,
  OrderDetail,
  OrderHighlightCounts,
  OrderingCustomer,
  OrderingCustomerSource,
  OrderingPriceSource,
  OrderNotice,
  OrderNotifier,
  OrderPage,
  OrderRepository,
  OrderStatisticsRepository,
  RouteCustomerSource,
  StatusChange,
} from "../ports";

/** Records the notifications the use cases ask for. */
export class FakeOrderNotifier implements OrderNotifier {
  readonly events: { type: string; actor: string; notice: OrderNotice | (OrderNotice & { status: string; reason: string | null }) }[] = [];
  async orderPlaced(actor: Actor, notice: OrderNotice) {
    this.events.push({ type: "orderPlaced", actor: actor.userId, notice });
  }
  async orderStatusChanged(actor: Actor, notice: OrderNotice & { status: "CONFIRMED" | "CANCELLED" | "IN_DELIVERY"; reason: string | null }) {
    this.events.push({ type: "orderStatusChanged", actor: actor.userId, notice });
  }
}

/** Valid RFC 4122 v4 ids (zod checks version and variant); the prefix keeps families apart. */
export const fakeUuid = (prefix: string, n: number) => `00000000-0000-4${prefix.slice(0, 3)}-8000-${String(n).padStart(12, "0")}`;

export class FakeOrderableFormats implements OrderableFormatSource {
  readonly formats = new Map<string, OrderableFormat>();
  async findOrderableFormats(_actor: Actor, formatIds: readonly string[]): Promise<ReadonlyMap<string, OrderableFormat>> {
    return new Map(formatIds.flatMap((id) => (this.formats.has(id) ? [[id, this.formats.get(id) as OrderableFormat] as const] : [])));
  }
}

export class FakeOrderingPrices implements OrderingPriceSource {
  readonly prices = new Map<string, Money>();
  async netPricesForCurrentCustomer(_actor: Actor, formatIds: readonly string[]): Promise<ReadonlyMap<string, Money>> {
    return new Map(formatIds.flatMap((id) => (this.prices.has(id) ? [[id, this.prices.get(id) as Money] as const] : [])));
  }
}

export class FakeOrderingCustomers implements OrderingCustomerSource {
  readonly customers = new Map<string, OrderingCustomer>();
  async findForOrdering(_actor: Actor, customerId: string): Promise<OrderingCustomer | null> {
    return this.customers.get(customerId) ?? null;
  }
}

export class FakeCartRepository implements CartRepository {
  readonly carts = new Map<string, Cart>();

  async find(_actor: Actor, customerId: string): Promise<Cart> {
    return this.carts.get(customerId) ?? { customerId, version: 0, lines: [] };
  }

  async saveLines(actor: Actor, customerId: string, lines: readonly CartLine[]): Promise<void> {
    const cart = await this.find(actor, customerId);
    const next = new Map(cart.lines.map((line) => [line.formatId, line]));
    for (const line of lines) next.set(line.formatId, line);
    this.carts.set(customerId, { customerId, version: cart.version + 1, lines: [...next.values()] });
  }

  async removeLine(actor: Actor, customerId: string, formatId: string): Promise<void> {
    const cart = await this.find(actor, customerId);
    this.carts.set(customerId, { customerId, version: cart.version + 1, lines: cart.lines.filter((l) => l.formatId !== formatId) });
  }
}

export class FakeDeliverySettings implements DeliverySettingsRepository {
  settings: DeliverySettings = {
    schedule: { deliveryWeekdays: [1, 2, 3, 4, 5], cutoffMinutes: 12 * 60, leadDays: 1, horizonDays: 14 },
    minimumOrder: Money.zero(),
  };
  readonly blackouts = new Map<string, BlackoutDate>();

  async get(): Promise<DeliverySettings> {
    return this.settings;
  }
  async save(_actor: Actor, settings: DeliverySettings): Promise<void> {
    this.settings = settings;
  }
  async listBlackoutDates(_actor: Actor, from: LocalDate): Promise<readonly BlackoutDate[]> {
    return [...this.blackouts.values()].filter((b) => b.date.compareTo(from) >= 0).sort((a, b) => a.date.compareTo(b.date));
  }
  async addBlackoutDate(_actor: Actor, blackout: BlackoutDate): Promise<Result<void, AppError>> {
    if (this.blackouts.has(blackout.date.toString())) return err(conflictError("BLACKOUT_DATE_EXISTS", "Date already blocked"));
    this.blackouts.set(blackout.date.toString(), blackout);
    return ok(undefined);
  }
  async removeBlackoutDate(_actor: Actor, date: LocalDate): Promise<void> {
    this.blackouts.delete(date.toString());
  }
}

/** In-memory orders. Mirrors the transactional contract: version check, numbering, cart emptied. */
export class FakeOrderRepository implements OrderRepository {
  readonly orders = new Map<string, OrderDetail>();
  readonly placed: NewOrder[] = [];
  private sequence = 0;

  constructor(private readonly carts: FakeCartRepository) {}

  async place(actor: Actor, order: NewOrder): Promise<Result<{ orderId: string; orderNumber: string }, AppError>> {
    const cart = await this.carts.find(actor, order.customerId);
    if (cart.version !== order.cartVersion) return err(conflictError("CART_CHANGED", "The cart changed"));
    this.sequence += 1;
    const orderId = fakeUuid("a000", this.sequence);
    const orderNumber = formatOrderNumber(order.numberYear, this.sequence);
    this.placed.push(order);
    this.orders.set(orderId, {
      id: orderId,
      orderNumber,
      status: "PENDING",
      placedAt: order.placedAt,
      requestedDeliveryDate: order.requestedDeliveryDate,
      total: order.total,
      itemCount: order.items.length,
      customerId: order.customerId,
      customerBusinessName: order.customerBusinessName,
      customerTaxId: order.customerTaxId,
      deliveryAddress: order.deliveryAddress,
      notes: order.notes,
      taxBase: order.taxBase,
      vatTotal: order.vatTotal,
      items: order.items.map((item, index) => ({ ...item, id: fakeUuid("i000", this.sequence * 1000 + index + 1) })),
      history: [{ fromStatus: null, toStatus: "PENDING", changedByRole: "CUSTOMER", reason: null, changedAt: order.placedAt }],
    });
    this.carts.carts.set(order.customerId, { customerId: order.customerId, version: cart.version + 1, lines: [] });
    return ok({ orderId, orderNumber });
  }

  async listForCustomer(_actor: Actor, customerId: string, page: { page: number; pageSize: number }): Promise<OrderPage> {
    const all = [...this.orders.values()].filter((o) => o.customerId === customerId).sort((a, b) => b.placedAt.getTime() - a.placedAt.getTime());
    return { items: all.slice((page.page - 1) * page.pageSize, page.page * page.pageSize), total: all.length };
  }

  async findById(_actor: Actor, orderId: string): Promise<OrderDetail | null> {
    return this.orders.get(orderId) ?? null;
  }

  async changeStatus(_actor: Actor, change: StatusChange): Promise<Result<void, AppError>> {
    const order = this.orders.get(change.orderId);
    if (!order || order.status !== change.from) return err(conflictError("ORDER_STATUS_CHANGED", "Status changed meanwhile"));
    this.orders.set(change.orderId, {
      ...order,
      status: change.to,
      history: [...order.history, { fromStatus: change.from, toStatus: change.to, changedByRole: change.role, reason: change.reason, changedAt: change.at }],
    });
    return ok(undefined);
  }

  async listForAdmin(_actor: Actor, filter: AdminOrderFilter): Promise<AdminOrderPage> {
    const search = filter.search?.toLocaleLowerCase("es");
    const all = [...this.orders.values()]
      .filter((o) => !filter.status || o.status === filter.status)
      .filter((o) => !filter.deliveryDate || o.requestedDeliveryDate.equals(filter.deliveryDate))
      .filter((o) => !search || o.customerBusinessName.toLocaleLowerCase("es").includes(search) || o.orderNumber.toLowerCase().includes(search))
      .filter((o) => !filter.customerIds || filter.customerIds.includes(o.customerId))
      .sort((a, b) => b.requestedDeliveryDate.compareTo(a.requestedDeliveryDate) || b.placedAt.getTime() - a.placedAt.getTime());
    return { items: all.slice((filter.page - 1) * filter.pageSize, filter.page * filter.pageSize), total: all.length };
  }

  async consolidationRows(_actor: Actor, query: { date: LocalDate; statuses: readonly OrderStatus[] }): Promise<readonly ConsolidationRow[]> {
    return [...this.orders.values()]
      .filter((o) => o.requestedDeliveryDate.equals(query.date) && query.statuses.includes(o.status))
      .flatMap((o) =>
        o.items.map((item) => ({
          orderId: o.id,
          orderNumber: o.orderNumber,
          customerBusinessName: o.customerBusinessName,
          status: o.status,
          formatId: item.formatId,
          productName: item.productName,
          sku: item.sku,
          formatName: item.formatName,
          unit: item.unit,
          decimals: item.decimals,
          quantityMilli: item.quantityMilli,
        })),
      );
  }

  async listForDeliveryDate(_actor: Actor, date: LocalDate): Promise<readonly DeliveryDayOrder[]> {
    return [...this.orders.values()]
      .filter((o) => o.requestedDeliveryDate.equals(date) && o.status !== "CANCELLED")
      .sort((a, b) => a.customerBusinessName.localeCompare(b.customerBusinessName, "es"))
      .map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        customerId: o.customerId,
        customerBusinessName: o.customerBusinessName,
        deliveryAddress: o.deliveryAddress,
        itemCount: o.itemCount,
        total: o.total,
      }));
  }
}

export class FakeRouteCustomers implements RouteCustomerSource {
  readonly routes = new Map<string, readonly string[]>();
  async customerIdsOfRoute(_actor: Actor, routeId: string): Promise<readonly string[] | null> {
    return this.routes.get(routeId) ?? null;
  }
}

/** Returns canned aggregates and records what was asked (the SQL is covered by integration tests). */
export class FakeOrderStatistics implements OrderStatisticsRepository {
  weeks: readonly WeekTotal[] = [];
  /** Answers for ranges starting on a given Monday (e.g. upcoming weeks); otherwise `weeks`. */
  readonly weeksByFrom = new Map<string, readonly WeekTotal[]>();
  formats: readonly FormatTotal[] = [];
  customers: readonly CustomerTotal[] = [];
  lastOrders: readonly CustomerLastOrder[] = [];
  counts: OrderHighlightCounts = { pending: 0, forDate: 0 };
  readonly ranges: DateRange[] = [];
  readonly lastOrderQueries: { customerIds: readonly string[]; onOrBefore: string; limit: number }[] = [];
  readonly countDates: LocalDate[] = [];

  async weeklyTotals(_actor: Actor, range: DateRange): Promise<readonly WeekTotal[]> {
    this.ranges.push(range);
    return this.weeksByFrom.get(range.from.toString()) ?? this.weeks;
  }
  async topFormats(_actor: Actor, range: DateRange, limit: number): Promise<readonly FormatTotal[]> {
    this.ranges.push(range);
    return this.formats.slice(0, limit);
  }
  async topCustomers(_actor: Actor, range: DateRange, limit: number): Promise<readonly CustomerTotal[]> {
    this.ranges.push(range);
    return this.customers.slice(0, limit);
  }
  async customersLastOrderedBefore(
    _actor: Actor,
    query: { readonly customerIds: readonly string[]; readonly onOrBefore: LocalDate; readonly limit: number },
  ): Promise<readonly CustomerLastOrder[]> {
    this.lastOrderQueries.push({ customerIds: query.customerIds, onOrBefore: query.onOrBefore.toString(), limit: query.limit });
    return this.lastOrders;
  }
  async highlightCounts(_actor: Actor, date: LocalDate): Promise<OrderHighlightCounts> {
    this.countDates.push(date);
    return this.counts;
  }
}

export class FakeActiveCustomers implements ActiveCustomerSource {
  ids: readonly string[] = [];
  async activeCustomerIds(): Promise<readonly string[]> {
    return this.ids;
  }
}
