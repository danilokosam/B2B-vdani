import { requireAdmin, type Session } from "@/modules/identity";
import type { Actor } from "@/shared/kernel/actor";
import type { Clock } from "@/shared/kernel/clock";
import { businessRuleError, notFoundError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import { archiveFormat, restoreFormat, type ProductFormat } from "../domain/product-format";
import type { CatalogRepository } from "./ports";
import { isUuid, parseFormatData } from "./validation";

const productNotFound = () => err(notFoundError("PRODUCT_NOT_FOUND", "Product not found"));
const formatNotFound = () => err(notFoundError("FORMAT_NOT_FOUND", "Format not found"));

/** Loads a format only through its product, so ids from another product never match. */
async function findFormat(
  catalog: CatalogRepository,
  actor: Actor,
  productId: string,
  formatId: string,
): Promise<Result<ProductFormat, AppError>> {
  if (!isUuid(productId) || !isUuid(formatId)) return formatNotFound();
  const detail = await catalog.findProduct(actor, productId);
  const format = detail?.formats.find((f) => f.id === formatId);
  return format ? ok(format) : formatNotFound();
}

export function makeCreateFormat(deps: { catalog: CatalogRepository }) {
  return async (session: Session | null, productId: string, input: unknown): Promise<Result<{ formatId: string }, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const data = parseFormatData(input);
    if (!data.ok) return data;
    const detail = isUuid(productId) ? await deps.catalog.findProduct(admin.value, productId) : null;
    if (!detail) return productNotFound();
    if (detail.product.archivedAt) return err(businessRuleError("PRODUCT_ARCHIVED", "Restore the product before adding formats"));
    return ok(await deps.catalog.createFormat(admin.value, productId, data.value));
  };
}

export function makeUpdateFormat(deps: { catalog: CatalogRepository }) {
  return async (session: Session | null, productId: string, formatId: string, input: unknown): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const data = parseFormatData(input);
    if (!data.ok) return data;
    const format = await findFormat(deps.catalog, admin.value, productId, formatId);
    if (!format.ok) return format;
    await deps.catalog.saveFormat(admin.value, { ...format.value, ...data.value });
    return ok(undefined);
  };
}

function formatTransition(
  deps: { catalog: CatalogRepository },
  transition: (format: ProductFormat) => Result<ProductFormat, AppError>,
) {
  return async (session: Session | null, productId: string, formatId: string): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const format = await findFormat(deps.catalog, admin.value, productId, formatId);
    if (!format.ok) return format;
    const next = transition(format.value);
    if (!next.ok) return next;
    await deps.catalog.saveFormat(admin.value, next.value);
    return ok(undefined);
  };
}

export function makeArchiveFormat(deps: { catalog: CatalogRepository; clock: Clock }) {
  return formatTransition(deps, (format) => archiveFormat(format, deps.clock.now()));
}

export function makeRestoreFormat(deps: { catalog: CatalogRepository }) {
  return formatTransition(deps, restoreFormat);
}
