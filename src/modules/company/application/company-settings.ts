import { requireActiveCustomer, requireAdmin, type Session } from "@/modules/identity";
import { notFoundError, validationError, type AppError } from "@/shared/kernel/errors";
import { validateImageBytes } from "@/shared/kernel/image-type";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { CompanySettings, PriceDisplayMode } from "../domain/company-settings";
import { companySettingsSchema } from "./inputs";
import type { CompanySettingsRepository, FileStorage, IdGenerator } from "./ports";

export function makeGetCompanySettings(deps: { readonly repo: CompanySettingsRepository }) {
  return async (session: Session | null): Promise<Result<CompanySettings, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    return ok(await deps.repo.get(admin.value));
  };
}

/** Every field but the display options may stay empty until the business fills it in. */
export function makeUpdateCompanySettings(deps: { readonly repo: CompanySettingsRepository }) {
  return async (session: Session | null, input: unknown): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const parsed = parseInput(companySettingsSchema, input);
    if (!parsed.ok) return parsed;
    const data = parsed.value;
    await deps.repo.save(admin.value, {
      legalName: data.legalName,
      commercialName: data.commercialName,
      taxId: data.taxId,
      fiscalAddress: { line: data.fiscalAddressLine, postalCode: data.fiscalPostalCode, city: data.fiscalCity, province: data.fiscalProvince },
      phone: data.phone,
      email: data.email,
      mercantileRegistry: data.mercantileRegistry,
      sanitaryRegistryNumber: data.sanitaryRegistryNumber,
      deliveryNoteLegalText: data.deliveryNoteLegalText,
      priceDisplayMode: data.priceDisplayMode,
      defaultDeliveryNoteValued: data.defaultDeliveryNote === "VALUED",
    });
    return ok(undefined);
  };
}

/**
 * Stores a new logo under a new random key. Previous logos are never deleted:
 * issued delivery notes keep referencing the logo they were issued with.
 */
export function makeUploadCompanyLogo(deps: { readonly repo: CompanySettingsRepository; readonly storage: FileStorage; readonly newId: IdGenerator }) {
  return async (session: Session | null, bytes: Uint8Array): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const image = validateImageBytes(bytes);
    if (!image.ok) return image;
    // The PDF engine embeds PNG and JPEG only.
    if (image.value.contentType === "image/webp") {
      return err(validationError("LOGO_TYPE_NOT_ALLOWED", "The logo must be a PNG or JPEG image"));
    }
    const storageKey = `company/logo-${deps.newId()}`;
    await deps.storage.put(storageKey, bytes, image.value.contentType);
    await deps.repo.setLogo(admin.value, storageKey);
    return ok(undefined);
  };
}

/** Stops using the logo on new delivery notes (the stored object is kept). */
export function makeRemoveCompanyLogo(deps: { readonly repo: CompanySettingsRepository }) {
  return async (session: Session | null): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    await deps.repo.setLogo(admin.value, null);
    return ok(undefined);
  };
}

export function makeGetCompanyLogo(deps: { readonly repo: CompanySettingsRepository; readonly storage: FileStorage }) {
  return async (session: Session | null): Promise<Result<{ bytes: Uint8Array; contentType: string }, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const { logoStorageKey } = await deps.repo.get(admin.value);
    const logo = logoStorageKey ? await deps.storage.get(logoStorageKey) : null;
    return logo ? ok(logo) : err(notFoundError("LOGO_NOT_FOUND", "No logo"));
  };
}

/** Presentation preference for catalog, cart and order pages (ADR-0019 §4). */
export function makeGetPriceDisplayMode(deps: { readonly repo: CompanySettingsRepository }) {
  return async (session: Session | null): Promise<Result<PriceDisplayMode, AppError>> => {
    const admin = requireAdmin(session);
    const actor = admin.ok ? admin : requireActiveCustomer(session);
    if (!actor.ok) return actor;
    return ok((await deps.repo.get(actor.value)).priceDisplayMode);
  };
}
