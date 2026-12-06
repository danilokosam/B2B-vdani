import "server-only";
import { createClient, isAuthApiError, type SupabaseClient } from "@supabase/supabase-js";
import { conflictError, InfrastructureError, validationError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { AuthAdminGateway } from "../../application/ports";
import type { SupabaseAdminConfig } from "./config";

const DUPLICATE_EMAIL_CODES = new Set(["email_exists", "user_already_exists"]);

/** Supabase Auth admin API (secret key). Server-only; never reachable from the browser. */
export class SupabaseAuthAdmin implements AuthAdminGateway {
  private readonly client: SupabaseClient;

  constructor(config: SupabaseAdminConfig) {
    this.client = createClient(config.url, config.secretKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }

  async createUser(input: { email: string; password: string }): Promise<Result<{ userId: string }, AppError>> {
    const { data, error } = await this.client.auth.admin.createUser({
      email: input.email,
      password: input.password,
      // The MVP has no email verification step: the admin approval is the gate (ADR-0015).
      email_confirm: true,
    });
    if (error) {
      if (isAuthApiError(error) && error.code && DUPLICATE_EMAIL_CODES.has(error.code)) {
        return err(conflictError("EMAIL_ALREADY_REGISTERED", "Email already registered"));
      }
      if (isAuthApiError(error) && error.code === "weak_password") {
        return err(validationError("WEAK_PASSWORD", "Password does not meet the security policy"));
      }
      throw new InfrastructureError("Could not create auth user", { cause: error });
    }
    return ok({ userId: data.user.id });
  }

  async deleteUser(userId: string): Promise<void> {
    const { error } = await this.client.auth.admin.deleteUser(userId);
    if (error && !(isAuthApiError(error) && (error.status === 404 || error.code === "user_not_found"))) {
      throw new InfrastructureError("Could not delete auth user", { cause: error });
    }
  }
}
