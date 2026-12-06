import { requireAdmin, type Session } from "@/modules/identity";
import type { AppError } from "@/shared/kernel/errors";
import { ok, type Result } from "@/shared/kernel/result";
import type { PriceList } from "../domain/price-list";
import type { PriceListRepository } from "./ports";

export function makeListPriceLists(deps: { priceLists: PriceListRepository }) {
  return async (session: Session | null): Promise<Result<readonly PriceList[], AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    return ok(await deps.priceLists.list(admin.value));
  };
}
