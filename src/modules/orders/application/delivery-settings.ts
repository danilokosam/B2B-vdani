import { requireAdmin, type Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import { businessRuleError, validationError, type AppError } from "@/shared/kernel/errors";
import { LocalDate, zonedNow } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { createDeliverySchedule } from "../domain/delivery-date-policy";
import { blackoutDateSchema, deliverySettingsSchema } from "./inputs";
import type { BlackoutDate, DeliverySettings, DeliverySettingsRepository } from "./ports";
import { fieldError } from "./shared";

interface SettingsDeps {
  readonly settings: DeliverySettingsRepository;
  readonly clock: Clock;
  readonly timeZone: string;
}

export interface DeliverySettingsView {
  readonly settings: DeliverySettings;
  readonly blackoutDates: readonly BlackoutDate[];
}

const today = (deps: SettingsDeps) => zonedNow(deps.clock.now(), deps.timeZone).date;

export function makeGetDeliverySettings(deps: SettingsDeps) {
  return async (session: Session | null): Promise<Result<DeliverySettingsView, AppError>> => {
    const actor = requireAdmin(session);
    if (!actor.ok) return actor;
    const [settings, blackoutDates] = await Promise.all([deps.settings.get(actor.value), deps.settings.listBlackoutDates(actor.value, today(deps))]);
    return ok({ settings, blackoutDates });
  };
}

export function makeUpdateDeliverySettings(deps: Pick<SettingsDeps, "settings">) {
  return async (session: Session | null, input: unknown): Promise<Result<void, AppError>> => {
    const actor = requireAdmin(session);
    if (!actor.ok) return actor;
    const parsed = parseInput(deliverySettingsSchema, input);
    if (!parsed.ok) return parsed;
    const { deliveryWeekdays, cutoffTime, leadDays, horizonDays, minimumOrder } = parsed.value;
    const [hours, minutes] = cutoffTime.split(":").map(Number);
    const schedule = createDeliverySchedule({
      deliveryWeekdays,
      cutoffMinutes: (hours ?? 0) * 60 + (minutes ?? 0),
      leadDays,
      horizonDays,
    });
    if (!schedule.ok) return fieldError(String(schedule.error.details?.field ?? "_form"), schedule.error);
    const amount = Money.parse(minimumOrder);
    if (!amount.ok || amount.value.isNegative()) {
      return fieldError("minimumOrder", validationError("INVALID_AMOUNT", "Minimum order must be zero or a positive amount"));
    }
    await deps.settings.save(actor.value, { schedule: schedule.value, minimumOrder: amount.value });
    return ok(undefined);
  };
}

export function makeAddBlackoutDate(deps: SettingsDeps) {
  return async (session: Session | null, input: unknown): Promise<Result<void, AppError>> => {
    const actor = requireAdmin(session);
    if (!actor.ok) return actor;
    const parsed = parseInput(blackoutDateSchema, input);
    if (!parsed.ok) return parsed;
    const date = LocalDate.parse(parsed.value.date);
    if (!date.ok) return fieldError("date", date.error);
    if (date.value.compareTo(today(deps)) < 0) return err(businessRuleError("BLACKOUT_DATE_IN_PAST", "Date is in the past"));
    return deps.settings.addBlackoutDate(actor.value, { date: date.value, reason: parsed.value.reason });
  };
}

export function makeRemoveBlackoutDate(deps: Pick<SettingsDeps, "settings">) {
  return async (session: Session | null, isoDate: string): Promise<Result<void, AppError>> => {
    const actor = requireAdmin(session);
    if (!actor.ok) return actor;
    const date = LocalDate.parse(isoDate);
    if (!date.ok) return fieldError("date", date.error);
    await deps.settings.removeBlackoutDate(actor.value, date.value);
    return ok(undefined);
  };
}
