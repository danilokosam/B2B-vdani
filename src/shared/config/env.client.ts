import { parseClientEnv, type ClientEnv } from "./env.schema";

/**
 * Browser-safe configuration. Each variable is referenced literally because
 * Next.js only inlines `process.env.NEXT_PUBLIC_*` expressions it can see
 * statically; spreading `process.env` would yield an empty object in the client.
 */
export const clientEnv: ClientEnv = parseClientEnv({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});
