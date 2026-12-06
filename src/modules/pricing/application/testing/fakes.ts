import type { Actor } from "@/shared/kernel/actor";
import { conflictError, type AppError } from "@/shared/kernel/errors";
import type { Money } from "@/shared/kernel/money";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { PriceList, PriceListDetail } from "../../domain/price-list";
import type {
  PriceableFormatInfo,
  PriceableFormatSource,
  PriceChange,
  PriceListData,
  PriceListRepository,
  PriceListUsage,
  PriceRepository,
} from "../ports";

export class FakePriceListRepository implements PriceListRepository {
  readonly lists = new Map<string, PriceListDetail>();
  private sequence = 0;

  async list(): Promise<readonly PriceList[]> {
    return [...this.lists.values()].filter((l) => !l.archivedAt);
  }

  async listAll(): Promise<readonly PriceListDetail[]> {
    return [...this.lists.values()];
  }

  async exists(_actor: Actor, id: string): Promise<boolean> {
    return Boolean(this.lists.get(id) && !this.lists.get(id)?.archivedAt);
  }

  async findById(_actor: Actor, id: string): Promise<PriceListDetail | null> {
    return this.lists.get(id) ?? null;
  }

  async create(_actor: Actor, data: PriceListData): Promise<Result<{ priceListId: string }, AppError>> {
    if (this.nameTaken(data.name)) return err(conflictError("PRICE_LIST_NAME_TAKEN", "Name taken"));
    const id = `00000000-0000-4000-8000-${String(++this.sequence).padStart(12, "0")}`;
    this.lists.set(id, { ...data, id, archivedAt: null });
    return ok({ priceListId: id });
  }

  async save(_actor: Actor, list: PriceListDetail): Promise<Result<void, AppError>> {
    if (this.nameTaken(list.name, list.id)) return err(conflictError("PRICE_LIST_NAME_TAKEN", "Name taken"));
    this.lists.set(list.id, list);
    return ok(undefined);
  }

  private nameTaken(name: string, exceptId?: string) {
    return [...this.lists.values()].some((l) => l.name.toLowerCase() === name.toLowerCase() && l.id !== exceptId);
  }
}

export class FakePriceRepository implements PriceRepository {
  /** priceListId -> formatId -> price */
  readonly prices = new Map<string, Map<string, Money>>();
  /** The list assigned to the current customer in tests. */
  customerListId: string | null = null;
  lastChanges: readonly PriceChange[] = [];

  async netPrices(_actor: Actor, priceListId: string) {
    return new Map(this.prices.get(priceListId) ?? []);
  }

  async applyChanges(_actor: Actor, priceListId: string, changes: readonly PriceChange[]) {
    this.lastChanges = changes;
    const list = this.prices.get(priceListId) ?? new Map<string, Money>();
    for (const change of changes) {
      if (change.netPrice) list.set(change.formatId, change.netPrice);
      else list.delete(change.formatId);
    }
    this.prices.set(priceListId, list);
  }

  async netPricesForCurrentCustomer(_actor: Actor, formatIds: readonly string[]) {
    const list = this.customerListId ? this.prices.get(this.customerListId) : undefined;
    return new Map([...(list ?? [])].filter(([id]) => formatIds.includes(id)));
  }
}

export class FakePriceableFormats implements PriceableFormatSource {
  constructor(readonly formats: PriceableFormatInfo[] = []) {}
  async listPriceableFormats() {
    return this.formats;
  }
}

export class FakePriceListUsage implements PriceListUsage {
  readonly counts = new Map<string, number>();
  async assignedCustomerCounts() {
    return this.counts;
  }
}
