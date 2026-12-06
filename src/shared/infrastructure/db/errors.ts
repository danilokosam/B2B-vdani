/**
 * Postgres error inspection. Drizzle wraps driver errors, so the original
 * error may be nested in `cause`.
 */
interface PostgresErrorShape {
  code?: string;
  constraint_name?: string;
  constraint?: string;
  cause?: unknown;
}

function findPostgresError(error: unknown): PostgresErrorShape | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current && typeof current === "object"; depth += 1) {
    const candidate = current as PostgresErrorShape;
    if (typeof candidate.code === "string" && /^[0-9A-Z]{5}$/.test(candidate.code)) return candidate;
    current = candidate.cause;
  }
  return undefined;
}

export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  const pg = findPostgresError(error);
  if (pg?.code !== "23505") return false;
  return !constraint || (pg.constraint_name ?? pg.constraint) === constraint;
}
