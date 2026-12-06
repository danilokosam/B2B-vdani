import { and, asc, eq, isNull } from "drizzle-orm";
import type { Database } from "@/shared/infrastructure/db/client";
import { withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import type { PriceListRepository } from "../application/ports";
import type { PriceList } from "../domain/price-list";
import { priceLists } from "./persistence/pricing.schema";

export class DrizzlePriceListRepository implements PriceListRepository {
  constructor(private readonly db: Database) {}

  list(actor: Actor): Promise<readonly PriceList[]> {
    return withUserContext(this.db, actor, (tx) =>
      tx
        .select({ id: priceLists.id, name: priceLists.name, description: priceLists.description })
        .from(priceLists)
        .where(isNull(priceLists.archivedAt))
        .orderBy(asc(priceLists.name)),
    );
  }

  async exists(actor: Actor, priceListId: string): Promise<boolean> {
    const rows = await withUserContext(this.db, actor, (tx) =>
      tx
        .select({ id: priceLists.id })
        .from(priceLists)
        .where(and(eq(priceLists.id, priceListId), isNull(priceLists.archivedAt))),
    );
    return rows.length > 0;
  }
}
