import type { NextRequest, NextResponse } from "next/server";
import { refreshSupabaseSession } from "@/modules/identity/infrastructure/supabase/refresh-session";
import { parseServerEnv } from "@/shared/config/env.schema";

/**
 * Entry point used by src/proxy.ts. Deliberately free of `server-only` imports
 * because the proxy may run outside the React Server environment.
 */
let config: { url: string; publishableKey: string } | undefined;

export function handleSessionRefresh(request: NextRequest): Promise<NextResponse> {
  if (!config) {
    const env = parseServerEnv(process.env);
    config = { url: env.SUPABASE_URL, publishableKey: env.SUPABASE_PUBLISHABLE_KEY };
  }
  return refreshSupabaseSession(request, config);
}
