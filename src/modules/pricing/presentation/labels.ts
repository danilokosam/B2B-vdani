/** Spanish messages for pricing error codes. */
export const PRICING_MESSAGES: Readonly<Record<string, string>> = {
  PRICE_LIST_NOT_FOUND: "No se ha encontrado la tarifa.",
  PRICE_LIST_NAME_TAKEN: "Ya existe una tarifa con ese nombre.",
  PRICE_LIST_IN_USE: "No se puede archivar: hay clientes con esta tarifa asignada.",
  PRICE_LIST_ALREADY_ARCHIVED: "La tarifa ya está archivada.",
  PRICE_LIST_NOT_ARCHIVED: "La tarifa no está archivada.",
  PRICE_LIST_ARCHIVED: "La tarifa está archivada. Restáurala para editar precios.",
  ADMIN_ROLE_REQUIRED: "Esta acción es solo para administradores.",
};
