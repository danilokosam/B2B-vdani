import { businessRuleError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";

/** How unit prices are shown (ADR-0019 §4). Never changes stored values or calculations. */
export const PRICE_DISPLAY_MODES = ["NET_PLUS_VAT", "VAT_INCLUSIVE"] as const;
export type PriceDisplayMode = (typeof PRICE_DISPLAY_MODES)[number];

export interface CompanyAddress {
  readonly line: string | null;
  readonly postalCode: string | null;
  readonly city: string | null;
  readonly province: string | null;
}

/** The single company settings row (ADR-0019 §5): ordinary data, editable by admins. */
export interface CompanySettings {
  readonly legalName: string | null;
  readonly commercialName: string | null;
  readonly taxId: string | null;
  readonly fiscalAddress: CompanyAddress;
  readonly phone: string | null;
  readonly email: string | null;
  /** Object key in private storage; never exposed to the browser. */
  readonly logoStorageKey: string | null;
  readonly mercantileRegistry: string | null;
  /** RGSEAA number. */
  readonly sanitaryRegistryNumber: string | null;
  readonly deliveryNoteLegalText: string | null;
  readonly priceDisplayMode: PriceDisplayMode;
  readonly defaultDeliveryNoteValued: boolean;
}

export const EMPTY_COMPANY_SETTINGS: CompanySettings = {
  legalName: null,
  commercialName: null,
  taxId: null,
  fiscalAddress: { line: null, postalCode: null, city: null, province: null },
  phone: null,
  email: null,
  logoStorageKey: null,
  mercantileRegistry: null,
  sanitaryRegistryNumber: null,
  deliveryNoteLegalText: null,
  priceDisplayMode: "NET_PLUS_VAT",
  defaultDeliveryNoteValued: false,
};

/** The supplier block copied into each issued delivery note (ADR-0009 snapshot). */
export interface CompanyIdentity {
  readonly legalName: string;
  readonly commercialName: string | null;
  readonly taxId: string;
  readonly fiscalAddress: { readonly line: string; readonly postalCode: string; readonly city: string; readonly province: string };
  readonly phone: string | null;
  readonly email: string | null;
  readonly logoStorageKey: string | null;
  readonly mercantileRegistry: string | null;
  readonly sanitaryRegistryNumber: string | null;
  readonly legalText: string | null;
}

const filled = (value: string | null): value is string => value !== null && value.trim() !== "";

/**
 * Delivery notes need the supplier's legal name, tax id and fiscal address.
 * Every missing field is reported at once (`details.missing`).
 */
export function issuingIdentity(settings: CompanySettings): Result<CompanyIdentity, AppError> {
  const { legalName, taxId, fiscalAddress: address } = settings;
  const required: readonly [string, string | null][] = [
    ["legalName", legalName],
    ["taxId", taxId],
    ["fiscalAddressLine", address.line],
    ["fiscalPostalCode", address.postalCode],
    ["fiscalCity", address.city],
    ["fiscalProvince", address.province],
  ];
  const missing = required.filter(([, value]) => !filled(value)).map(([field]) => field);
  if (missing.length > 0 || !filled(legalName) || !filled(taxId) || !filled(address.line) || !filled(address.postalCode) || !filled(address.city) || !filled(address.province)) {
    return err(businessRuleError("COMPANY_DATA_INCOMPLETE", "Company data required on delivery notes is missing", { missing: missing.join(",") }));
  }
  return ok({
    legalName,
    commercialName: settings.commercialName,
    taxId,
    fiscalAddress: { line: address.line, postalCode: address.postalCode, city: address.city, province: address.province },
    phone: settings.phone,
    email: settings.email,
    logoStorageKey: settings.logoStorageKey,
    mercantileRegistry: settings.mercantileRegistry,
    sanitaryRegistryNumber: settings.sanitaryRegistryNumber,
    legalText: settings.deliveryNoteLegalText,
  });
}
