const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const SECRET_FIELDS = new Set(["password"]);

/**
 * Converts submitted form data into a plain object for use-case input.
 * Dotted names ("billingAddress.city") become nested objects. Values stay
 * strings: validation and coercion belong to the use case's schema.
 */
export function formDataToObject(formData: FormData): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [name, value] of formData.entries()) {
    if (typeof value !== "string" || name.startsWith("$ACTION")) continue;
    const path = name.split(".");
    if (path.some((segment) => FORBIDDEN_KEYS.has(segment))) continue;

    let target = result;
    path.slice(0, -1).forEach((segment) => {
      const next = target[segment];
      target[segment] = next && typeof next === "object" ? next : {};
      target = target[segment] as Record<string, unknown>;
    });
    const key = path[path.length - 1] ?? name;
    const previous = target[key];
    // A repeated name (checkbox group) becomes an array; a single value stays a string.
    target[key] = previous === undefined ? value : Array.isArray(previous) ? [...previous, value] : typeof previous === "string" ? [previous, value] : value;
  }
  return result;
}

/** Flat submitted values (minus secrets) to keep the user's input after a failed submission. */
export function formValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [name, value] of formData.entries()) {
    if (typeof value === "string" && !name.startsWith("$ACTION") && !SECRET_FIELDS.has(name)) values[name] = value;
  }
  return values;
}
