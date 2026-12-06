import type { Actor } from "@/shared/kernel/actor";
import type { PriceList } from "../domain/price-list";

export interface PriceListRepository {
  /** Non-archived price lists visible to the actor (RLS: admins all, customers their own). */
  list(actor: Actor): Promise<readonly PriceList[]>;
  exists(actor: Actor, priceListId: string): Promise<boolean>;
}
