import { requireAdmin, type Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import { businessRuleError, notFoundError, type AppError } from "@/shared/kernel/errors";
import type { LocalDate } from "@/shared/kernel/local-date";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { assignRouteSchema, dateFilterSchema, routeSchema } from "./inputs";
import type { DeliveryDayOrder, DeliveryOrderSource, Route, RouteRef, RouteRepository } from "./ports";
import { dateOrToday, isUuid } from "./shared";

const routeNotFound = () => err(notFoundError("ROUTE_NOT_FOUND", "Route not found"));

export function makeListRoutes(deps: { readonly routes: RouteRepository }) {
  return async (session: Session | null): Promise<Result<readonly Route[], AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    return ok(await deps.routes.list(admin.value));
  };
}

export function makeCreateRoute(deps: { readonly routes: RouteRepository }) {
  return async (session: Session | null, input: unknown): Promise<Result<{ routeId: string }, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const data = parseInput(routeSchema, input);
    if (!data.ok) return data;
    return deps.routes.create(admin.value, data.value);
  };
}

export function makeUpdateRoute(deps: { readonly routes: RouteRepository }) {
  return async (session: Session | null, routeId: string, input: unknown): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const data = parseInput(routeSchema, input);
    if (!data.ok) return data;
    if (!isUuid(routeId) || !(await deps.routes.findById(admin.value, routeId))) return routeNotFound();
    return deps.routes.save(admin.value, routeId, data.value);
  };
}

export function makeGetCustomerRoute(deps: { readonly routes: RouteRepository }) {
  return async (session: Session | null, customerId: string): Promise<Result<RouteRef | null, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    return ok(isUuid(customerId) ? await deps.routes.routeOfCustomer(admin.value, customerId) : null);
  };
}

/** A customer belongs to at most one route; an empty choice removes the assignment. */
export function makeAssignCustomerRoute(deps: { readonly routes: RouteRepository }) {
  return async (session: Session | null, customerId: string, input: unknown): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const parsed = parseInput(assignRouteSchema, input ?? {});
    if (!parsed.ok) return parsed;
    if (!isUuid(customerId)) return err(notFoundError("CUSTOMER_NOT_FOUND", "Customer not found"));
    const { routeId } = parsed.value;
    if (routeId) {
      const route = await deps.routes.findById(admin.value, routeId);
      if (!route) return routeNotFound();
      if (!route.isActive) return err(businessRuleError("ROUTE_INACTIVE", "Inactive routes cannot be assigned"));
    }
    await deps.routes.assignCustomer(admin.value, customerId, routeId ?? null);
    return ok(undefined);
  };
}

export interface RouteSheet {
  readonly date: LocalDate;
  /** Routes by name; orders of customers without a route come last (route null). */
  readonly groups: readonly { readonly route: RouteRef | null; readonly orders: readonly DeliveryDayOrder[] }[];
}

const collator = new Intl.Collator("es", { sensitivity: "base", numeric: true });

/** The day's non-cancelled orders grouped by each customer's current route (ADR-0020). */
export function makeGetRouteSheet(deps: {
  readonly orders: DeliveryOrderSource;
  readonly routes: RouteRepository;
  readonly clock: Clock;
  readonly timeZone: string;
}) {
  return async (session: Session | null, input: unknown): Promise<Result<RouteSheet, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const parsed = parseInput(dateFilterSchema, input ?? {});
    if (!parsed.ok) return parsed;
    const date = dateOrToday(parsed.value.date, deps.clock.now(), deps.timeZone);
    if (!date.ok) return date;
    const orders = await deps.orders.listForDate(admin.value, date.value);
    const assigned = await deps.routes.routesOfCustomers(admin.value, [...new Set(orders.map((o) => o.customerId))]);
    const groups = new Map<string, { route: RouteRef | null; orders: DeliveryDayOrder[] }>();
    for (const order of orders) {
      const route = assigned.get(order.customerId) ?? null;
      const key = route?.id ?? "";
      const group = groups.get(key) ?? { route, orders: [] };
      group.orders.push(order);
      groups.set(key, group);
    }
    const sorted = [...groups.values()].sort((a, b) =>
      a.route && b.route ? collator.compare(a.route.name, b.route.name) : a.route ? -1 : b.route ? 1 : 0,
    );
    return ok({ date: date.value, groups: sorted });
  };
}
