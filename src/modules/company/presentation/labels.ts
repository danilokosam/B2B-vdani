import type { PriceDisplayMode } from "../domain/company-settings";

/** Spanish UI labels and messages for the company module. */
export const PRICE_DISPLAY_LABELS: Readonly<Record<PriceDisplayMode, string>> = {
  NET_PLUS_VAT: "Sin IVA (+ IVA aparte)",
  VAT_INCLUSIVE: "Con IVA incluido",
};

export const COMPANY_MESSAGES: Readonly<Record<string, string>> = {
  LOGO_NOT_FOUND: "No hay logotipo.",
  LOGO_TYPE_NOT_ALLOWED: "El logotipo debe ser PNG o JPEG (los albaranes en PDF no admiten WebP).",
  IMAGE_TYPE_NOT_ALLOWED: "El archivo no es una imagen PNG o JPEG.",
  IMAGE_TOO_LARGE: "La imagen supera los 4 MB.",
};
