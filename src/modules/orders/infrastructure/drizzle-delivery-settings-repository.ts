import { asc, eq, gte } from "drizzle-orm";
import type { Database } from "@/shared/infrastructure/db/client";
import { isUniqueViolation } from "@/shared/infrastructure/db/errors";
import { withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import { conflictError, InfrastructureError, type AppError } from "@/shared/kernel/errors";
import { LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { BlackoutDate, DeliverySettings, DeliverySettingsRepository } from "../application/ports";
import { deliveryBlackoutDates, deliverySettings } from "./persistence/orders.schema";

const SETTINGS_ROW = 1;

/** Dates come from a `date` column as "YYYY-MM-DD"; anything else is a bug. */
function toLocalDate(value: string): LocalDate {
  const parsed = LocalDate.parse(value);
  if (!parsed.ok) throw new InfrastructureError("Unexpected date value from the database");
  return parsed.value;
}

export class DrizzleDeliverySettingsRepository implements DeliverySettingsRepository {
  constructor(private readonly db: Database) {}

  async get(actor: Actor): Promise<DeliverySettings> {
    const [row] = await withUserContext(this.db, actor, (tx) => tx.select().from(deliverySettings).where(eq(deliverySettings.id, SETTINGS_ROW)));
    // The migration inserts the row; RLS hides it from users who may not read it.
    if (!row) throw new InfrastructureError("Delivery settings are not readable or missing");
    return {
      schedule: { deliveryWeekdays: row.deliveryWeekdays, cutoffMinutes: row.cutoffMinutes, leadDays: row.leadDays, horizonDays: row.horizonDays },
      minimumOrder: Money.fromCents(row.minimumOrderCents),
    };
  }

  async save(actor: Actor, settings: DeliverySettings): Promise<void> {
    await withUserContext(this.db, actor, (tx) =>
      tx
        .update(deliverySettings)
        .set({
          deliveryWeekdays: [...settings.schedule.deliveryWeekdays],
          cutoffMinutes: settings.schedule.cutoffMinutes,
          leadDays: settings.schedule.leadDays,
          horizonDays: settings.schedule.horizonDays,
          minimumOrderCents: settings.minimumOrder.cents,
          updatedAt: new Date(),
        })
        .where(eq(deliverySettings.id, SETTINGS_ROW)),
    );
  }

  async listBlackoutDates(actor: Actor, from: LocalDate): Promise<readonly BlackoutDate[]> {
    const rows = await withUserContext(this.db, actor, (tx) =>
      tx.select().from(deliveryBlackoutDates).where(gte(deliveryBlackoutDates.date, from.toString())).orderBy(asc(deliveryBlackoutDates.date)),
    );
    return rows.map((row) => ({ date: toLocalDate(row.date), reason: row.reason }));
  }

  async addBlackoutDate(actor: Actor, blackout: BlackoutDate): Promise<Result<void, AppError>> {
    try {
      await withUserContext(this.db, actor, (tx) =>
        tx.insert(deliveryBlackoutDates).values({ date: blackout.date.toString(), reason: blackout.reason }),
      );
      return ok(undefined);
    } catch (error) {
      if (isUniqueViolation(error)) return err(conflictError("BLACKOUT_DATE_EXISTS", "This date is already blocked"));
      throw error;
    }
  }

  async removeBlackoutDate(actor: Actor, date: LocalDate): Promise<void> {
    await withUserContext(this.db, actor, (tx) => tx.delete(deliveryBlackoutDates).where(eq(deliveryBlackoutDates.date, date.toString())));
  }
}
