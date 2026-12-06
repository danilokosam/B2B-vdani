import { and, asc, count, eq, ilike, inArray, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import type { Database, DatabaseTransaction } from "@/shared/infrastructure/db/client";
import { isUniqueViolation } from "@/shared/infrastructure/db/errors";
import { likePattern } from "@/shared/infrastructure/db/like";
import { withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import { conflictError, InfrastructureError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import type {
  CatalogRepository,
  CatalogRow,
  FormatData,
  NewProductImage,
  OrderableFormatInfo,
  PriceableFormat,
  ProductData,
  ProductDetail,
  ProductListFilter,
  ProductListPage,
} from "../application/ports";
import type { Product } from "../domain/product";
import type { ProductFormat } from "../domain/product-format";
import type { ImageContentType, ProductImage } from "../domain/product-image";
import { productFormats, productImages, products } from "./persistence/catalog.schema";

const SKU_CONSTRAINT = "products_sku_unique";
const skuTaken = () => err(conflictError("SKU_ALREADY_EXISTS", "A product with this SKU already exists"));

/** Escapes LIKE wildcards so user search text is matched literally. */

type ProductRow = typeof products.$inferSelect;
type FormatRow = typeof productFormats.$inferSelect;
type ImageRow = typeof productImages.$inferSelect;

const toProduct = (row: ProductRow): Product => ({
  id: row.id,
  sku: row.sku,
  name: row.name,
  description: row.description,
  vatRateBp: row.vatRateBp,
  isAvailable: row.isAvailable,
  archivedAt: row.archivedAt,
  createdAt: row.createdAt,
});

const toFormat = (row: FormatRow): ProductFormat => ({
  id: row.id,
  productId: row.productId,
  name: row.name,
  unit: row.unit,
  decimals: row.decimals,
  minimumMilli: row.minQuantityMilli,
  stepMilli: row.stepMilli,
  isAvailable: row.isAvailable,
  sortOrder: row.sortOrder,
  nominalWeightMilli: row.nominalWeightMilli,
  archivedAt: row.archivedAt,
});

const IMAGE_TYPES = new Set<string>(["image/jpeg", "image/png", "image/webp"]);

const toImage = (row: ImageRow): ProductImage => {
  // The column has a check constraint; this guards the type narrowing.
  if (!IMAGE_TYPES.has(row.contentType)) throw new InfrastructureError("Unexpected image content type");
  return {
    id: row.id,
    productId: row.productId,
    storageKey: row.storageKey,
    contentType: row.contentType as ImageContentType,
    altText: row.altText,
    sortOrder: row.sortOrder,
  };
};

const formatValues = (data: FormatData) => ({
  name: data.name,
  unit: data.unit,
  decimals: data.decimals,
  minQuantityMilli: data.minimumMilli,
  stepMilli: data.stepMilli,
  isAvailable: data.isAvailable,
  sortOrder: data.sortOrder,
  nominalWeightMilli: data.nominalWeightMilli,
});

/** All reads and writes run under the actor's RLS context (customers see only the active catalog). */
export class DrizzleCatalogRepository implements CatalogRepository {
  constructor(private readonly db: Database) {}

  listProducts(actor: Actor, filter: ProductListFilter): Promise<ProductListPage> {
    const conditions: SQL[] = [filter.archive === "archived" ? isNotNull(products.archivedAt) : isNull(products.archivedAt)];
    if (filter.search) {
      const match = or(ilike(products.name, likePattern(filter.search)), ilike(products.sku, likePattern(filter.search)));
      if (match) conditions.push(match);
    }
    const where = and(...conditions);
    return withUserContext(this.db, actor, async (tx) => {
      const items = await tx
        .select({
          id: products.id,
          sku: products.sku,
          name: products.name,
          vatRateBp: products.vatRateBp,
          isAvailable: products.isAvailable,
          archivedAt: products.archivedAt,
          // Qualified by hand: Drizzle leaves columns unqualified inside raw subqueries.
          formatCount: sql<number>`(
            select count(*) from public.product_formats f
            where f.product_id = "products"."id" and f.archived_at is null
          )::int`,
        })
        .from(products)
        .where(where)
        .orderBy(asc(products.name), asc(products.id))
        .limit(filter.pageSize)
        .offset((filter.page - 1) * filter.pageSize);
      const [total] = await tx.select({ value: count() }).from(products).where(where);
      return { items, total: total?.value ?? 0 };
    });
  }

  findProduct(actor: Actor, productId: string): Promise<ProductDetail | null> {
    return withUserContext(this.db, actor, async (tx) => {
      const [product] = await tx.select().from(products).where(eq(products.id, productId));
      if (!product) return null;
      const formats = await tx
        .select()
        .from(productFormats)
        .where(eq(productFormats.productId, productId))
        .orderBy(asc(productFormats.sortOrder), asc(productFormats.name));
      const images = await tx
        .select()
        .from(productImages)
        .where(eq(productImages.productId, productId))
        .orderBy(asc(productImages.sortOrder), asc(productImages.createdAt));
      return { product: toProduct(product), formats: formats.map(toFormat), images: images.map(toImage) };
    });
  }

  async createProduct(actor: Actor, data: ProductData): Promise<Result<{ productId: string }, AppError>> {
    try {
      const [created] = await withUserContext(this.db, actor, (tx) =>
        tx.insert(products).values(data).returning({ id: products.id }),
      );
      if (!created) throw new InfrastructureError("Product insert returned no row");
      return ok({ productId: created.id });
    } catch (error) {
      if (isUniqueViolation(error, SKU_CONSTRAINT)) return skuTaken();
      throw error;
    }
  }

  async saveProduct(actor: Actor, product: Product): Promise<Result<void, AppError>> {
    try {
      const updated = await withUserContext(this.db, actor, (tx) =>
        tx
          .update(products)
          .set({
            sku: product.sku,
            name: product.name,
            description: product.description,
            vatRateBp: product.vatRateBp,
            isAvailable: product.isAvailable,
            archivedAt: product.archivedAt,
            updatedAt: new Date(),
          })
          .where(eq(products.id, product.id))
          .returning({ id: products.id }),
      );
      if (updated.length !== 1) throw new InfrastructureError("Product update affected no row");
      return ok(undefined);
    } catch (error) {
      if (isUniqueViolation(error, SKU_CONSTRAINT)) return skuTaken();
      throw error;
    }
  }

  async createFormat(actor: Actor, productId: string, data: FormatData): Promise<{ formatId: string }> {
    const [created] = await withUserContext(this.db, actor, (tx) =>
      tx
        .insert(productFormats)
        .values({ productId, ...formatValues(data) })
        .returning({ id: productFormats.id }),
    );
    if (!created) throw new InfrastructureError("Format insert returned no row");
    return { formatId: created.id };
  }

  async saveFormat(actor: Actor, format: ProductFormat): Promise<void> {
    const updated = await withUserContext(this.db, actor, (tx) =>
      tx
        .update(productFormats)
        .set({ ...formatValues(format), archivedAt: format.archivedAt, updatedAt: new Date() })
        .where(eq(productFormats.id, format.id))
        .returning({ id: productFormats.id }),
    );
    if (updated.length !== 1) throw new InfrastructureError("Format update affected no row");
  }

  async addImage(actor: Actor, image: NewProductImage): Promise<{ imageId: string }> {
    const [created] = await withUserContext(this.db, actor, (tx) =>
      tx
        .insert(productImages)
        .values({
          ...image,
          sortOrder: sql`(select coalesce(max(i.sort_order) + 1, 0) from public.product_images i where i.product_id = ${image.productId})`,
        })
        .returning({ id: productImages.id }),
    );
    if (!created) throw new InfrastructureError("Image insert returned no row");
    return { imageId: created.id };
  }

  async findImage(actor: Actor, imageId: string): Promise<ProductImage | null> {
    const [row] = await withUserContext(this.db, actor, (tx) => tx.select().from(productImages).where(eq(productImages.id, imageId)));
    return row ? toImage(row) : null;
  }

  async removeImage(actor: Actor, imageId: string): Promise<void> {
    await withUserContext(this.db, actor, (tx) => tx.delete(productImages).where(eq(productImages.id, imageId)));
  }

  listCatalog(actor: Actor, filter: { search?: string | undefined; productId?: string }): Promise<readonly CatalogRow[]> {
    const conditions: SQL[] = [isNull(products.archivedAt)];
    if (filter.productId) conditions.push(eq(products.id, filter.productId));
    if (filter.search) {
      const match = or(ilike(products.name, likePattern(filter.search)), ilike(products.sku, likePattern(filter.search)));
      if (match) conditions.push(match);
    }
    // Three queries in one transaction, never one per product (no N+1).
    return withUserContext(this.db, actor, async (tx) => {
      const productRows = await tx.select().from(products).where(and(...conditions)).orderBy(asc(products.name));
      if (productRows.length === 0) return [];
      const ids = productRows.map((p) => p.id);
      const [formatRows, imageRows] = await this.catalogChildren(tx, ids);
      return productRows.map((row) => ({
        product: toProduct(row),
        formats: formatRows.filter((f) => f.productId === row.id).map(toFormat),
        imageIds: imageRows.filter((i) => i.productId === row.id).map((i) => i.id),
      }));
    });
  }

  listPriceableFormats(actor: Actor): Promise<readonly PriceableFormat[]> {
    return withUserContext(this.db, actor, (tx) =>
      tx
        .select({
          formatId: productFormats.id,
          productId: products.id,
          productName: products.name,
          sku: products.sku,
          formatName: productFormats.name,
          unit: productFormats.unit,
          isAvailable: productFormats.isAvailable,
        })
        .from(productFormats)
        .innerJoin(products, eq(products.id, productFormats.productId))
        .where(and(isNull(productFormats.archivedAt), isNull(products.archivedAt)))
        .orderBy(asc(products.name), asc(productFormats.sortOrder), asc(productFormats.name)),
    );
  }

  async findOrderableFormats(actor: Actor, formatIds: readonly string[]): Promise<ReadonlyMap<string, OrderableFormatInfo>> {
    if (formatIds.length === 0) return new Map();
    const rows = await withUserContext(this.db, actor, (tx) =>
      tx
        .select({
          formatId: productFormats.id,
          productId: products.id,
          productName: products.name,
          sku: products.sku,
          formatName: productFormats.name,
          unit: productFormats.unit,
          decimals: productFormats.decimals,
          minimumMilli: productFormats.minQuantityMilli,
          stepMilli: productFormats.stepMilli,
          vatRateBp: products.vatRateBp,
          nominalWeightMilli: productFormats.nominalWeightMilli,
          productAvailable: products.isAvailable,
          formatAvailable: productFormats.isAvailable,
        })
        .from(productFormats)
        .innerJoin(products, eq(products.id, productFormats.productId))
        .where(and(inArray(productFormats.id, [...formatIds]), isNull(productFormats.archivedAt), isNull(products.archivedAt))),
    );
    return new Map(
      rows.map(({ productAvailable, formatAvailable, ...row }) => [row.formatId, { ...row, orderable: productAvailable && formatAvailable }]),
    );
  }

  private catalogChildren(tx: DatabaseTransaction, productIds: string[]) {
    return Promise.all([
      tx
        .select()
        .from(productFormats)
        .where(and(inArray(productFormats.productId, productIds), isNull(productFormats.archivedAt)))
        .orderBy(asc(productFormats.sortOrder), asc(productFormats.name)),
      tx
        .select({ id: productImages.id, productId: productImages.productId })
        .from(productImages)
        .where(inArray(productImages.productId, productIds))
        .orderBy(asc(productImages.sortOrder), asc(productImages.createdAt)),
    ]);
  }
}
