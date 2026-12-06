import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import { formatPercentFromBasisPoints } from "@/shared/ui/lib/money-format";
import { VAT_RATE_OPTIONS_BP } from "../domain/product";

/** Spanish UI labels and messages for the catalog module. */
export const UNIT_LABELS: Readonly<Record<MeasurementUnit, string>> = {
  UNIT: "Unidad",
  PACKAGE: "Paquete",
  BOX: "Caja",
  KILOGRAM: "Kilogramo",
  LITER: "Litro",
};

/** Short unit suffix for quantities ("0,5 kg", "2 paquetes"). */
export const UNIT_SHORT: Readonly<Record<MeasurementUnit, string>> = {
  UNIT: "ud.",
  PACKAGE: "paq.",
  BOX: "caja",
  KILOGRAM: "kg",
  LITER: "l",
};

export const UNIT_OPTIONS = Object.entries(UNIT_LABELS).map(([value, label]) => ({ value, label }));

export const DECIMALS_OPTIONS = [
  { value: "0", label: "Sin decimales (unidades enteras)" },
  { value: "1", label: "1 decimal" },
  { value: "2", label: "2 decimales" },
  { value: "3", label: "3 decimales (gramos)" },
];

export const VAT_OPTIONS = VAT_RATE_OPTIONS_BP.map((bp) => ({ value: String(bp), label: `IVA ${formatPercentFromBasisPoints(bp)}` }));

export const CATALOG_MESSAGES: Readonly<Record<string, string>> = {
  SKU_ALREADY_EXISTS: "Ya existe un producto con esta referencia (SKU).",
  PRODUCT_NOT_FOUND: "No se ha encontrado el producto.",
  FORMAT_NOT_FOUND: "No se ha encontrado el formato.",
  PRODUCT_ARCHIVED: "El producto está archivado. Restáuralo para modificarlo.",
  PRODUCT_ALREADY_ARCHIVED: "El producto ya está archivado.",
  PRODUCT_NOT_ARCHIVED: "El producto no está archivado.",
  FORMAT_ALREADY_ARCHIVED: "El formato ya está archivado.",
  FORMAT_NOT_ARCHIVED: "El formato no está archivado.",
  IMAGE_NOT_FOUND: "No se ha encontrado la imagen.",
  IMAGE_TYPE_NOT_ALLOWED: "Solo se admiten imágenes JPEG, PNG o WebP.",
  IMAGE_TOO_LARGE: "La imagen supera los 4 MB.",
  IMAGE_LIMIT_REACHED: "Un producto puede tener como máximo 8 imágenes.",
  ADMIN_ROLE_REQUIRED: "Esta acción es solo para administradores.",
};

export const productImageUrl = (imageId: string) => `/imagenes/productos/${imageId}`;
