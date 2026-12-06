import { requireAdmin, type Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import { notFoundError, type AppError } from "@/shared/kernel/errors";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { archiveProduct, restoreProduct, type Product } from "../domain/product";
import { productListFilterSchema } from "./inputs";
import type { CatalogRepository, ProductDetail, ProductListPage } from "./ports";
import { isUuid, parseProductData } from "./validation";

export const PRODUCT_PAGE_SIZE = 25;

const productNotFound = () => err(notFoundError("PRODUCT_NOT_FOUND", "Product not found"));

export function makeListProducts(deps: { catalog: CatalogRepository }) {
  return async (session: Session | null, input: unknown): Promise<Result<ProductListPage, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const filter = parseInput(productListFilterSchema, input);
    if (!filter.ok) return filter;
    return ok(await deps.catalog.listProducts(admin.value, { ...filter.value, pageSize: PRODUCT_PAGE_SIZE }));
  };
}

export function makeGetProduct(deps: { catalog: CatalogRepository }) {
  return async (session: Session | null, productId: string): Promise<Result<ProductDetail, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    if (!isUuid(productId)) return productNotFound();
    const detail = await deps.catalog.findProduct(admin.value, productId);
    return detail ? ok(detail) : productNotFound();
  };
}

export function makeCreateProduct(deps: { catalog: CatalogRepository }) {
  return async (session: Session | null, input: unknown): Promise<Result<{ productId: string }, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const data = parseProductData(input);
    if (!data.ok) return data;
    return deps.catalog.createProduct(admin.value, data.value);
  };
}

export function makeUpdateProduct(deps: { catalog: CatalogRepository }) {
  return async (session: Session | null, productId: string, input: unknown): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const data = parseProductData(input);
    if (!data.ok) return data;
    const detail = isUuid(productId) ? await deps.catalog.findProduct(admin.value, productId) : null;
    if (!detail) return productNotFound();
    return deps.catalog.saveProduct(admin.value, { ...detail.product, ...data.value });
  };
}

function productTransition(
  deps: { catalog: CatalogRepository },
  transition: (product: Product) => Result<Product, AppError>,
) {
  return async (session: Session | null, productId: string): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const detail = isUuid(productId) ? await deps.catalog.findProduct(admin.value, productId) : null;
    if (!detail) return productNotFound();
    const next = transition(detail.product);
    if (!next.ok) return next;
    return deps.catalog.saveProduct(admin.value, next.value);
  };
}

/** Archived products disappear from the customer catalog but stay for order history. */
export function makeArchiveProduct(deps: { catalog: CatalogRepository; clock: Clock }) {
  return productTransition(deps, (product) => archiveProduct(product, deps.clock.now()));
}

export function makeRestoreProduct(deps: { catalog: CatalogRepository }) {
  return productTransition(deps, restoreProduct);
}
