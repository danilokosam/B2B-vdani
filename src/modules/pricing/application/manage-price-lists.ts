import { requireAdmin, type Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import { notFoundError, type AppError } from "@/shared/kernel/errors";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { archivePriceList, restorePriceList, type PriceListDetail } from "../domain/price-list";
import { isUuid, priceListSchema } from "./inputs";
import type { PriceListRepository, PriceListUsage } from "./ports";

export interface PriceListOverview extends PriceListDetail {
  readonly assignedCustomers: number;
}

const notFound = () => err(notFoundError("PRICE_LIST_NOT_FOUND", "Price list not found"));

export function makeListPriceListsForAdmin(deps: { priceLists: PriceListRepository; usage: PriceListUsage }) {
  return async (session: Session | null): Promise<Result<readonly PriceListOverview[], AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const [lists, counts] = await Promise.all([deps.priceLists.listAll(admin.value), deps.usage.assignedCustomerCounts(admin.value)]);
    return ok(lists.map((list) => ({ ...list, assignedCustomers: counts.get(list.id) ?? 0 })));
  };
}

export function makeGetPriceList(deps: { priceLists: PriceListRepository; usage: PriceListUsage }) {
  return async (session: Session | null, priceListId: string): Promise<Result<PriceListOverview, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const list = isUuid(priceListId) ? await deps.priceLists.findById(admin.value, priceListId) : null;
    if (!list) return notFound();
    const counts = await deps.usage.assignedCustomerCounts(admin.value);
    return ok({ ...list, assignedCustomers: counts.get(list.id) ?? 0 });
  };
}

export function makeCreatePriceList(deps: { priceLists: PriceListRepository }) {
  return async (session: Session | null, input: unknown): Promise<Result<{ priceListId: string }, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const data = parseInput(priceListSchema, input);
    if (!data.ok) return data;
    return deps.priceLists.create(admin.value, data.value);
  };
}

export function makeUpdatePriceList(deps: { priceLists: PriceListRepository }) {
  return async (session: Session | null, priceListId: string, input: unknown): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const data = parseInput(priceListSchema, input);
    if (!data.ok) return data;
    const list = isUuid(priceListId) ? await deps.priceLists.findById(admin.value, priceListId) : null;
    if (!list) return notFound();
    return deps.priceLists.save(admin.value, { ...list, ...data.value });
  };
}

export function makeArchivePriceList(deps: { priceLists: PriceListRepository; usage: PriceListUsage; clock: Clock }) {
  return async (session: Session | null, priceListId: string): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const list = isUuid(priceListId) ? await deps.priceLists.findById(admin.value, priceListId) : null;
    if (!list) return notFound();
    const counts = await deps.usage.assignedCustomerCounts(admin.value);
    const next = archivePriceList(list, { assignedCustomers: counts.get(list.id) ?? 0, at: deps.clock.now() });
    if (!next.ok) return next;
    return deps.priceLists.save(admin.value, next.value);
  };
}

export function makeRestorePriceList(deps: { priceLists: PriceListRepository }) {
  return async (session: Session | null, priceListId: string): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const list = isUuid(priceListId) ? await deps.priceLists.findById(admin.value, priceListId) : null;
    if (!list) return notFound();
    const next = restorePriceList(list);
    if (!next.ok) return next;
    return deps.priceLists.save(admin.value, next.value);
  };
}
