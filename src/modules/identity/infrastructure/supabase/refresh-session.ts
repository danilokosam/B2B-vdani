import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseConfig } from "./config";

/**
 * Refreshes the Supabase session cookie before the route renders. Server
 * Components cannot write cookies, so an expired access token must be renewed
 * here. This is NOT an authorization check: pages and use cases still verify
 * the session and role on the server.
 */
export async function refreshSupabaseSession(request: NextRequest, config: SupabaseConfig): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        // Cache headers prevent CDNs from caching responses that set auth cookies.
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });
  await supabase.auth.getClaims();
  return response;
}
