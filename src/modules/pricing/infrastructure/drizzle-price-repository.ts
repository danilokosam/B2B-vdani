import { and, eq, inArray, sql } from "drizzle-orm";
import type { Database } from "@/shared/infrastructure/db/client";
import { withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import { Money } from "@/shared/kernel/money";
import type { PriceChange, PriceRepository } from "../application/ports";
import { priceListItems } from "./persistence/pricing.schema";

const toMap = (rows: readonly { formatId: string; cents: bigint }[]) =>
  new Map(rows.map((row) => [row.formatId, Money.fromCents(row.cents)] as const));

export class DrizzlePriceRepository implements PriceRepository {
  constructor(private readonly db: Database) {}

  async netPrices(actor: Actor, priceListId: string) {
    const rows = await withUserContext(this.db, actor, (tx) =>
      tx
        .select({ formatId: priceListItems.productFormatId, cents: priceListItems.unitPriceCents })
        .from(priceListItems)
        .where(eq(priceListItems.priceListId, priceListId)),
    );
    return toMap(rows);
  }

  async applyChanges(actor: Actor, priceListId: string, changes: readonly PriceChange[]): Promise<void> {
    const removed = changes.filter((c) => c.netPrice === null).map((c) => c.formatId);
    const upserts = changes.flatMap((c) =>
      c.netPrice ? [{ priceListId, productFormatId: c.formatId, unitPriceCents: c.netPrice.cents }] : [],
    );
    await withUserContext(this.db, actor, async (tx) => {
      if (removed.length > 0) {
        await tx
          .delete(priceListItems)
          .where(and(eq(priceListItems.priceListId, priceListId), inArray(priceListItems.productFormatId, removed)));
      }
      if (upserts.length > 0) {
        await tx
          .insert(priceListItems)
          .values(upserts)
          .onConflictDoUpdate({
            target: [priceListItems.priceListId, priceListItems.productFormatId],
            set: { unitPriceCents: sql`excluded.unit_price_cents`, updatedAt: new Date() },
          });
      }
    });
  }

  async netPricesForCurrentCustomer(actor: Actor, formatIds: readonly string[]) {
    if (formatIds.length === 0) return new Map<string, Money>();
    // app.current_price_list_id() is null unless the actor's customer is ACTIVE.
    const rows = await withUserContext(this.db, actor, (tx) =>
      tx
        .select({ formatId: priceListItems.productFormatId, cents: priceListItems.unitPriceCents })
        .from(priceListItems)
        .where(
          and(
            eq(priceListItems.priceListId, sql`(select app.current_price_list_id())`),
            inArray(priceListItems.productFormatId, [...formatIds]),
          ),
        ),
    );
    return toMap(rows);
  }
}
