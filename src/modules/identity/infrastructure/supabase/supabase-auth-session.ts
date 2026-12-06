import "server-only";
import { isAuthApiError } from "@supabase/supabase-js";
import { InfrastructureError, unauthenticatedError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { AuthSessionGateway } from "../../application/ports";
import type { SupabaseConfig } from "./config";
import { createSupabaseServerClient } from "./server-client";

const RATE_LIMIT_CODES = new Set(["over_request_rate_limit", "over_email_send_rate_limit"]);

/** Cookie-based session using Supabase Auth. Each call binds to the current request's cookies. */
export class SupabaseAuthSession implements AuthSessionGateway {
  constructor(private readonly config: SupabaseConfig) {}

  async signInWithPassword(email: string, password: string): Promise<Result<{ userId: string }, AppError>> {
    const supabase = await createSupabaseServerClient(this.config);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (isAuthApiError(error) && error.code && RATE_LIMIT_CODES.has(error.code)) {
        return err(unauthenticatedError("AUTH_RATE_LIMITED", "Too many sign-in attempts"));
      }
      if (isAuthApiError(error) && error.status >= 400 && error.status < 500) {
        // Same answer for unknown email and wrong password: no account enumeration.
        return err(unauthenticatedError("INVALID_CREDENTIALS", "Invalid email or password"));
      }
      throw new InfrastructureError("Authentication provider error", { cause: error });
    }
    return ok({ userId: data.user.id });
  }

  async signOut(): Promise<void> {
    const supabase = await createSupabaseServerClient(this.config);
    await supabase.auth.signOut();
  }

  async currentUserId(): Promise<string | null> {
    const supabase = await createSupabaseServerClient(this.config);
    // getClaims verifies the JWT (signature and expiry); never trust getSession() on the server.
    const { data, error } = await supabase.auth.getClaims();
    if (error || !data) return null;
    return typeof data.claims.sub === "string" ? data.claims.sub : null;
  }
}
