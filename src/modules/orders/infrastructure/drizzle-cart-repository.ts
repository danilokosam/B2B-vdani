import { and, asc, eq, sql } from "drizzle-orm";
import type { Database } from "@/shared/infrastructure/db/client";
import { withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import type { Cart, CartLine, CartRepository } from "../application/ports";
import { cartItems, carts } from "./persistence/orders.schema";

export class DrizzleCartRepository implements CartRepository {
  constructor(private readonly db: Database) {}

  async find(actor: Actor, customerId: string): Promise<Cart> {
    return withUserContext(this.db, actor, async (tx) => {
      const [cart] = await tx.select({ version: carts.version }).from(carts).where(eq(carts.customerId, customerId));
      const lines = await tx
        .select({ formatId: cartItems.productFormatId, quantityMilli: cartItems.quantityMilli })
        .from(cartItems)
        .where(eq(cartItems.customerId, customerId))
        .orderBy(asc(cartItems.addedAt), asc(cartItems.productFormatId));
      return { customerId, version: cart?.version ?? 0, lines };
    });
  }

  async saveLines(actor: Actor, customerId: string, lines: readonly CartLine[]): Promise<void> {
    if (lines.length === 0) return;
    await withUserContext(this.db, actor, async (tx) => {
      await tx
        .insert(carts)
        .values({ customerId, version: 1 })
        .onConflictDoUpdate({ target: carts.customerId, set: { version: sql`${carts.version} + 1`, updatedAt: new Date() } });
      await tx
        .insert(cartItems)
        .values(lines.map((line) => ({ customerId, productFormatId: line.formatId, quantityMilli: line.quantityMilli })))
        .onConflictDoUpdate({
          target: [cartItems.customerId, cartItems.productFormatId],
          set: { quantityMilli: sql`excluded.quantity_milli` },
        });
    });
  }

  async removeLine(actor: Actor, customerId: string, formatId: string): Promise<void> {
    await withUserContext(this.db, actor, async (tx) => {
      await tx.delete(cartItems).where(and(eq(cartItems.customerId, customerId), eq(cartItems.productFormatId, formatId)));
      await tx.update(carts).set({ version: sql`${carts.version} + 1`, updatedAt: new Date() }).where(eq(carts.customerId, customerId));
    });
  }
}
