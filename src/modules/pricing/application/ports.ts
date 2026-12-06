import type { Actor } from "@/shared/kernel/actor";
import type { AppError } from "@/shared/kernel/errors";
import type { Money } from "@/shared/kernel/money";
import type { Result } from "@/shared/kernel/result";
import type { PriceList, PriceListDetail } from "../domain/price-list";

export interface PriceListData {
  readonly name: string;
  readonly description: string | null;
}

export interface PriceListRepository {
  /** Non-archived price lists visible to the actor (RLS: admins all, customers their own). */
  list(actor: Actor): Promise<readonly PriceList[]>;
  /** All lists, archived included (admin management). */
  listAll(actor: Actor): Promise<readonly PriceListDetail[]>;
  exists(actor: Actor, priceListId: string): Promise<boolean>;
  findById(actor: Actor, priceListId: string): Promise<PriceListDetail | null>;
  /** Fails with `PRICE_LIST_NAME_TAKEN` on a duplicate name. */
  create(actor: Actor, data: PriceListData): Promise<Result<{ priceListId: string }, AppError>>;
  save(actor: Actor, list: PriceListDetail): Promise<Result<void, AppError>>;
}

export interface PriceChange {
  readonly formatId: string;
  /** `null` removes the price: the format is no longer orderable with this list. */
  readonly netPrice: Money | null;
}

export interface PriceRepository {
  netPrices(actor: Actor, priceListId: string): Promise<ReadonlyMap<string, Money>>;
  /** Applies all changes in one transaction. */
  applyChanges(actor: Actor, priceListId: string, changes: readonly PriceChange[]): Promise<void>;
  /** Prices of the list assigned to the actor's (active) customer. */
  netPricesForCurrentCustomer(actor: Actor, formatIds: readonly string[]): Promise<ReadonlyMap<string, Money>>;
}

/** Sellable formats to price (implemented by catalog, wired in the container). */
export interface PriceableFormatSource {
  listPriceableFormats(actor: Actor): Promise<readonly PriceableFormatInfo[]>;
}

export interface PriceableFormatInfo {
  readonly formatId: string;
  readonly productId: string;
  readonly productName: string;
  readonly sku: string;
  readonly formatName: string;
  readonly unit: string;
  readonly isAvailable: boolean;
}

/** How many customers use each list (implemented by customers, wired in the container). */
export interface PriceListUsage {
  assignedCustomerCounts(actor: Actor): Promise<ReadonlyMap<string, number>>;
}
