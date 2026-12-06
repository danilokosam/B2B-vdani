import { and, asc, eq, isNull } from "drizzle-orm";
import type { Database } from "@/shared/infrastructure/db/client";
import { isUniqueViolation } from "@/shared/infrastructure/db/errors";
import { withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import { conflictError, InfrastructureError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { PriceListData, PriceListRepository } from "../application/ports";
import type { PriceList, PriceListDetail } from "../domain/price-list";
import { priceLists } from "./persistence/pricing.schema";

const nameTaken = () => err(conflictError("PRICE_LIST_NAME_TAKEN", "A price list with this name already exists"));
const isNameViolation = (error: unknown) =>
  isUniqueViolation(error, "price_lists_name_unique") || isUniqueViolation(error, "price_lists_name_lower_key");

const detailColumns = {
  id: priceLists.id,
  name: priceLists.name,
  description: priceLists.description,
  archivedAt: priceLists.archivedAt,
};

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

  listAll(actor: Actor): Promise<readonly PriceListDetail[]> {
    return withUserContext(this.db, actor, (tx) =>
      tx.select(detailColumns).from(priceLists).orderBy(asc(priceLists.archivedAt), asc(priceLists.name)),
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

  async findById(actor: Actor, priceListId: string): Promise<PriceListDetail | null> {
    const [row] = await withUserContext(this.db, actor, (tx) =>
      tx.select(detailColumns).from(priceLists).where(eq(priceLists.id, priceListId)),
    );
    return row ?? null;
  }

  async create(actor: Actor, data: PriceListData): Promise<Result<{ priceListId: string }, AppError>> {
    try {
      const [created] = await withUserContext(this.db, actor, (tx) =>
        tx.insert(priceLists).values(data).returning({ id: priceLists.id }),
      );
      if (!created) throw new InfrastructureError("Price list insert returned no row");
      return ok({ priceListId: created.id });
    } catch (error) {
      if (isNameViolation(error)) return nameTaken();
      throw error;
    }
  }

  async save(actor: Actor, list: PriceListDetail): Promise<Result<void, AppError>> {
    try {
      const updated = await withUserContext(this.db, actor, (tx) =>
        tx
          .update(priceLists)
          .set({ name: list.name, description: list.description, archivedAt: list.archivedAt, updatedAt: new Date() })
          .where(eq(priceLists.id, list.id))
          .returning({ id: priceLists.id }),
      );
      if (updated.length !== 1) throw new InfrastructureError("Price list update affected no row");
      return ok(undefined);
    } catch (error) {
      if (isNameViolation(error)) return nameTaken();
      throw error;
    }
  }
}
