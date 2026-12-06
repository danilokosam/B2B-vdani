import "server-only";
import { parseServerEnv, type ServerEnv } from "./env.schema";

let cached: ServerEnv | undefined;

/**
 * Validated server configuration. Parsed lazily on first use so that builds and
 * pages that need no secrets do not require them; the first request that does
 * fails loudly with the list of invalid variables.
 */
export function getServerEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
