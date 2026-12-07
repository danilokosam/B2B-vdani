import type { Actor } from "@/shared/kernel/actor";
import { conflictError, type AppError } from "@/shared/kernel/errors";
import type { Money } from "@/shared/kernel/money";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { Product } from "../../domain/product";
import type { ProductFormat } from "../../domain/product-format";
import type { ProductImage } from "../../domain/product-image";
import type {
  CatalogRepository,
  CatalogRow,
  CustomerPriceSource,
  FileStorage,
  FormatData,
  NewProductImage,
  OrderableFormatInfo,
  PriceableFormat,
  ProductData,
  ProductDetail,
  ProductListFilter,
  ProductListPage,
} from "../ports";

const uuid = (prefix: string, n: number) => `00000000-0000-4000-${prefix}-${String(n).padStart(12, "0")}`;

/** In-memory catalog (no RLS: authorization is the use cases' job). */
export class FakeCatalogRepository implements CatalogRepository {
  readonly products = new Map<string, Product>();
  readonly formats = new Map<string, ProductFormat>();
  readonly images = new Map<string, ProductImage>();
  failOnAddImage = false;
  lastCatalogFilter: { search?: string | undefined; productId?: string } | undefined;
  private sequence = 0;

  async listProducts(_actor: Actor, filter: ProductListFilter): Promise<ProductListPage> {
    const items = [...this.products.values()]
      .filter((p) => (filter.archive === "archived" ? p.archivedAt !== null : p.archivedAt === null))
      .map((p) => ({ ...p, formatCount: [...this.formats.values()].filter((f) => f.productId === p.id).length }));
    return { items, total: items.length };
  }

  async findProduct(_actor: Actor, productId: string): Promise<ProductDetail | null> {
    const product = this.products.get(productId);
    if (!product) return null;
    return {
      product,
      formats: [...this.formats.values()].filter((f) => f.productId === productId),
      images: [...this.images.values()].filter((i) => i.productId === productId),
    };
  }

  async createProduct(_actor: Actor, data: ProductData): Promise<Result<{ productId: string }, AppError>> {
    if (this.skuTaken(data.sku)) return err(conflictError("SKU_ALREADY_EXISTS", "SKU already exists"));
    const id = uuid("8000", ++this.sequence);
    this.products.set(id, { ...data, id, archivedAt: null, createdAt: new Date("2026-12-06T10:00:00Z") });
    return ok({ productId: id });
  }

  async saveProduct(_actor: Actor, product: Product): Promise<Result<void, AppError>> {
    if (this.skuTaken(product.sku, product.id)) return err(conflictError("SKU_ALREADY_EXISTS", "SKU already exists"));
    this.products.set(product.id, product);
    return ok(undefined);
  }

  async createFormat(_actor: Actor, productId: string, data: FormatData): Promise<{ formatId: string }> {
    const id = uuid("9000", ++this.sequence);
    this.formats.set(id, { ...data, id, productId, archivedAt: null });
    return { formatId: id };
  }

  async saveFormat(_actor: Actor, format: ProductFormat): Promise<void> {
    this.formats.set(format.id, format);
  }

  async addImage(_actor: Actor, image: NewProductImage): Promise<{ imageId: string }> {
    if (this.failOnAddImage) throw new Error("database unavailable");
    const id = uuid("a000", ++this.sequence);
    this.images.set(id, { ...image, id, sortOrder: this.images.size });
    return { imageId: id };
  }

  async findImage(_actor: Actor, imageId: string): Promise<ProductImage | null> {
    return this.images.get(imageId) ?? null;
  }

  async removeImage(_actor: Actor, imageId: string): Promise<void> {
    this.images.delete(imageId);
  }

  async listCatalog(_actor: Actor, filter: { search?: string | undefined; productId?: string }): Promise<readonly CatalogRow[]> {
    this.lastCatalogFilter = filter;
    return [...this.products.values()]
      .filter((p) => p.archivedAt === null && (!filter.productId || p.id === filter.productId))
      .map((product) => ({
        product,
        formats: [...this.formats.values()].filter((f) => f.productId === product.id && f.archivedAt === null),
        imageIds: [...this.images.values()].filter((i) => i.productId === product.id).map((i) => i.id),
      }));
  }

  async listPriceableFormats(): Promise<readonly PriceableFormat[]> {
    return [...this.formats.values()].map((f) => {
      const product = this.products.get(f.productId);
      return {
        formatId: f.id,
        productId: f.productId,
        productName: product?.name ?? "",
        sku: product?.sku ?? "",
        formatName: f.name,
        unit: f.unit,
        isAvailable: f.isAvailable,
      };
    });
  }

  async findOrderableFormats(_actor: Actor, formatIds: readonly string[]): Promise<ReadonlyMap<string, OrderableFormatInfo>> {
    const found = new Map<string, OrderableFormatInfo>();
    for (const id of formatIds) {
      const format = this.formats.get(id);
      const product = format ? this.products.get(format.productId) : undefined;
      if (!format || !product || format.archivedAt || product.archivedAt) continue;
      found.set(id, {
        formatId: id,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        formatName: format.name,
        unit: format.unit,
        decimals: format.decimals,
        minimumMilli: format.minimumMilli,
        stepMilli: format.stepMilli,
        vatRateBp: product.vatRateBp,
        nominalWeightMilli: format.nominalWeightMilli,
        orderable: product.isAvailable && format.isAvailable,
      });
    }
    return found;
  }

  private skuTaken(sku: string, exceptId?: string): boolean {
    return [...this.products.values()].some((p) => p.sku === sku && p.id !== exceptId);
  }
}

export class FakeFileStorage implements FileStorage {
  readonly objects = new Map<string, { bytes: Uint8Array; contentType: string }>();
  /** Downloads made: each one is bandwidth on the real bucket. */
  reads = 0;

  async put(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
    this.objects.set(key, { bytes, contentType });
  }

  async get(key: string) {
    this.reads += 1;
    return this.objects.get(key) ?? null;
  }

  async remove(key: string): Promise<void> {
    this.objects.delete(key);
  }
}

export class FakeCustomerPriceSource implements CustomerPriceSource {
  constructor(readonly prices = new Map<string, Money>()) {}

  async netPricesForCurrentCustomer(_actor: Actor, formatIds: readonly string[]) {
    return new Map([...this.prices].filter(([id]) => formatIds.includes(id)));
  }
}
