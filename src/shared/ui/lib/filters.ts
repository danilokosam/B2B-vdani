type SearchParamValue = string | readonly string[] | undefined;

/** Whether any of `keys` holds a non-blank value: decides when «Limpiar filtros» is worth showing. */
export function hasActiveFilters(params: Readonly<Record<string, SearchParamValue>>, keys: readonly string[]): boolean {
  return keys.some((key) => {
    const value = params[key];
    const values = typeof value === "string" ? [value] : (value ?? []);
    return values.some((entry) => entry.trim() !== "");
  });
}
