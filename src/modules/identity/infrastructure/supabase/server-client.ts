import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { SupabaseConfig } from "./config";

/**
 * Supabase client bound to the current request's cookies (Server Components,
 * Server Actions, route handlers).
 */
export async function createSupabaseServerClient(config: SupabaseConfig) {
  const cookieStore = await cookies();
  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Server Components cannot set cookies. Expected: the proxy refreshes
          // the session cookie on every navigation (src/proxy.ts).
        }
      },
    },
  });
}
