import type { Actor } from "@/shared/kernel/actor";
import type { AppError } from "@/shared/kernel/errors";
import type { Money } from "@/shared/kernel/money";
import type { Result } from "@/shared/kernel/result";
import type { QuantityRuleProps } from "@/shared/kernel/quantity-rule";
import type { Product } from "../domain/product";
import type { ProductFormat } from "../domain/product-format";
import type { ImageContentType, ProductImage } from "../domain/product-image";

export type ArchiveFilter = "active" | "archived";

export interface ProductListFilter {
  readonly search?: string | undefined;
  readonly archive: ArchiveFilter;
  readonly page: number;
  readonly pageSize: number;
}

export interface ProductSummary {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly vatRateBp: number;
  readonly isAvailable: boolean;
  readonly archivedAt: Date | null;
  readonly formatCount: number;
}

export interface ProductListPage {
  readonly items: readonly ProductSummary[];
  readonly total: number;
}

export interface ProductDetail {
  readonly product: Product;
  /** All formats, archived included, ordered by sort order then name. */
  readonly formats: readonly ProductFormat[];
  readonly images: readonly ProductImage[];
}

export interface ProductData {
  readonly sku: string;
  readonly name: string;
  readonly description: string | null;
  readonly vatRateBp: number;
  readonly isAvailable: boolean;
}

export interface FormatData extends QuantityRuleProps {
  readonly name: string;
  readonly nominalWeightMilli: number | null;
  readonly isAvailable: boolean;
  readonly sortOrder: number;
}

export interface NewProductImage {
  readonly productId: string;
  readonly storageKey: string;
  readonly contentType: ImageContentType;
  readonly altText: string | null;
}

/** Customer-visible catalog rows (RLS also hides archived rows from customers). */
export interface CatalogRow {
  readonly product: Product;
  readonly formats: readonly ProductFormat[];
  readonly imageIds: readonly string[];
}

export interface CatalogRepository {
  listProducts(actor: Actor, filter: ProductListFilter): Promise<ProductListPage>;
  findProduct(actor: Actor, productId: string): Promise<ProductDetail | null>;
  /** Fails with `SKU_ALREADY_EXISTS` on a duplicate SKU. */
  createProduct(actor: Actor, data: ProductData): Promise<Result<{ productId: string }, AppError>>;
  saveProduct(actor: Actor, product: Product): Promise<Result<void, AppError>>;
  createFormat(actor: Actor, productId: string, data: FormatData): Promise<{ formatId: string }>;
  saveFormat(actor: Actor, format: ProductFormat): Promise<void>;
  addImage(actor: Actor, image: NewProductImage): Promise<{ imageId: string }>;
  findImage(actor: Actor, imageId: string): Promise<ProductImage | null>;
  removeImage(actor: Actor, imageId: string): Promise<void>;
  /** Non-archived products with their non-archived formats, for the customer catalog. */
  listCatalog(actor: Actor, filter: { readonly search?: string | undefined; readonly productId?: string }): Promise<readonly CatalogRow[]>;
  /** Every non-archived format with its product, for price editing. */
  listPriceableFormats(actor: Actor): Promise<readonly PriceableFormat[]>;
  /** Non-archived formats of non-archived products among `formatIds`, keyed by id (one query). */
  findOrderableFormats(actor: Actor, formatIds: readonly string[]): Promise<ReadonlyMap<string, OrderableFormatInfo>>;
}

export interface PriceableFormat {
  readonly formatId: string;
  readonly productId: string;
  readonly productName: string;
  readonly sku: string;
  readonly formatName: string;
  readonly unit: QuantityRuleProps["unit"];
  readonly isAvailable: boolean;
}

/** What ordering needs about a format (exposed to the orders module through a port). */
export interface OrderableFormatInfo {
  readonly formatId: string;
  readonly productId: string;
  readonly productName: string;
  readonly sku: string;
  readonly formatName: string;
  readonly unit: QuantityRuleProps["unit"];
  readonly decimals: number;
  readonly minimumMilli: number;
  readonly stepMilli: number;
  readonly vatRateBp: number;
  readonly nominalWeightMilli: number | null;
  /** Product and format both available. */
  readonly orderable: boolean;
}

/** Binary object storage for product images (private bucket). */
export interface FileStorage {
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<{ bytes: Uint8Array; contentType: string } | null>;
  remove(key: string): Promise<void>;
}

/** Net prices of the current customer's price list (implemented by pricing). */
export interface CustomerPriceSource {
  netPricesForCurrentCustomer(actor: Actor, formatIds: readonly string[]): Promise<ReadonlyMap<string, Money>>;
}

/** Generates unique storage keys; injectable for tests. */
export type IdGenerator = () => string;
