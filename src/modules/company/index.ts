/** Public API of the company module: supplier data and presentation defaults (ADR-0019). */
export type { CompanyAddress, CompanyIdentity, CompanySettings, PriceDisplayMode } from "./domain/company-settings";
export { EMPTY_COMPANY_SETTINGS, issuingIdentity, PRICE_DISPLAY_MODES } from "./domain/company-settings";
export type { CompanySettingsData, CompanySettingsRepository, FileStorage as CompanyFileStorage } from "./application/ports";
export { LEGAL_TEXT_MAX_LENGTH } from "./application/inputs";
export {
  makeGetCompanyLogo,
  makeGetCompanySettings,
  makeGetPriceDisplayMode,
  makeRemoveCompanyLogo,
  makeUpdateCompanySettings,
  makeUploadCompanyLogo,
} from "./application/company-settings";
