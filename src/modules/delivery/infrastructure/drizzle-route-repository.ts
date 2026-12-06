import { asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import type { Database, DatabaseTransaction } from "@/shared/infrastructure/db/client";
import { isUniqueViolation } from "@/shared/infrastructure/db/errors";
import { withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import { conflictError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { Route, RouteData, RouteRef, RouteRepository } from "../application/ports";
import { deliveryRouteCustomers, deliveryRoutes } from "./persistence/delivery.schema";

const NAME_KEY = "delivery_routes_name_lower_key";
const nameTaken = () => err(conflictError("ROUTE_NAME_EXISTS", "A route with this name already exists"));

export class DrizzleRouteRepository implements RouteRepository {
  constructor(private readonly db: Database) {}

  private selectRoutes(tx: DatabaseTransaction) {
    return tx
      .select({
        id: deliveryRoutes.id,
        name: deliveryRoutes.name,
        description: deliveryRoutes.description,
        isActive: deliveryRoutes.isActive,
        customerCount: count(deliveryRouteCustomers.customerId),
      })
      .from(deliveryRoutes)
      .leftJoin(deliveryRouteCustomers, eq(deliveryRouteCustomers.routeId, deliveryRoutes.id))
      .groupBy(deliveryRoutes.id);
  }

  async list(actor: Actor): Promise<readonly Route[]> {
    return withUserContext(this.db, actor, (tx) =>
      this.selectRoutes(tx).orderBy(desc(deliveryRoutes.isActive), asc(sql`lower(${deliveryRoutes.name})`)),
    );
  }

  async findById(actor: Actor, routeId: string): Promise<Route | null> {
    const [row] = await withUserContext(this.db, actor, (tx) => this.selectRoutes(tx).where(eq(deliveryRoutes.id, routeId)));
    return row ?? null;
  }

  async create(actor: Actor, data: RouteData): Promise<Result<{ routeId: string }, AppError>> {
    try {
      const [row] = await withUserContext(this.db, actor, (tx) =>
        tx.insert(deliveryRoutes).values(data).returning({ id: deliveryRoutes.id }),
      );
      if (!row) throw new Error("Route insert returned no row");
      return ok({ routeId: row.id });
    } catch (error) {
      if (isUniqueViolation(error, NAME_KEY)) return nameTaken();
      throw error;
    }
  }

  async save(actor: Actor, routeId: string, data: RouteData): Promise<Result<void, AppError>> {
    try {
      await withUserContext(this.db, actor, (tx) =>
        tx
          .update(deliveryRoutes)
          .set({ ...data, updatedAt: new Date() })
          .where(eq(deliveryRoutes.id, routeId)),
      );
      return ok(undefined);
    } catch (error) {
      if (isUniqueViolation(error, NAME_KEY)) return nameTaken();
      throw error;
    }
  }

  async routeOfCustomer(actor: Actor, customerId: string): Promise<RouteRef | null> {
    const found = await this.routesOfCustomers(actor, [customerId]);
    return found.get(customerId) ?? null;
  }

  async assignCustomer(actor: Actor, customerId: string, routeId: string | null): Promise<void> {
    await withUserContext(this.db, actor, async (tx) => {
      if (routeId === null) {
        await tx.delete(deliveryRouteCustomers).where(eq(deliveryRouteCustomers.customerId, customerId));
        return;
      }
      await tx
        .insert(deliveryRouteCustomers)
        .values({ customerId, routeId })
        .onConflictDoUpdate({ target: deliveryRouteCustomers.customerId, set: { routeId, assignedAt: new Date() } });
    });
  }

  async customerIdsOfRoute(actor: Actor, routeId: string): Promise<readonly string[] | null> {
    return withUserContext(this.db, actor, async (tx) => {
      const [route] = await tx.select({ id: deliveryRoutes.id }).from(deliveryRoutes).where(eq(deliveryRoutes.id, routeId));
      if (!route) return null;
      const rows = await tx
        .select({ customerId: deliveryRouteCustomers.customerId })
        .from(deliveryRouteCustomers)
        .where(eq(deliveryRouteCustomers.routeId, routeId));
      return rows.map((row) => row.customerId);
    });
  }

  async routesOfCustomers(actor: Actor, customerIds: readonly string[]): Promise<ReadonlyMap<string, RouteRef>> {
    if (customerIds.length === 0) return new Map();
    const rows = await withUserContext(this.db, actor, (tx) =>
      tx
        .select({ customerId: deliveryRouteCustomers.customerId, id: deliveryRoutes.id, name: deliveryRoutes.name })
        .from(deliveryRouteCustomers)
        .innerJoin(deliveryRoutes, eq(deliveryRoutes.id, deliveryRouteCustomers.routeId))
        .where(inArray(deliveryRouteCustomers.customerId, [...customerIds])),
    );
    return new Map(rows.map((row) => [row.customerId, { id: row.id, name: row.name }]));
  }
}
