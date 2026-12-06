import { z } from "zod";
import { forbiddenError, type AppError } from "@/shared/kernel/errors";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { Session } from "../domain/session";
import type { GetCurrentSession } from "./get-current-session";
import type { AuthSessionGateway } from "./ports";

const signInSchema = z.object({
  email: z.string({ error: "required" }).trim().toLowerCase().pipe(z.email({ error: "invalid_email" })),
  password: z.string({ error: "required" }).min(1, { error: "required" }).max(128, { error: "too_long" }),
});

export function makeSignIn(deps: { auth: AuthSessionGateway; getCurrentSession: GetCurrentSession }) {
  return async (input: unknown): Promise<Result<Session, AppError>> => {
    const parsed = parseInput(signInSchema, input);
    if (!parsed.ok) return parsed;

    const signedIn = await deps.auth.signInWithPassword(parsed.value.email, parsed.value.password);
    if (!signedIn.ok) return signedIn;

    const session = await deps.getCurrentSession();
    if (!session) {
      // Valid credentials but no usable application account: do not keep the cookie.
      await deps.auth.signOut();
      return err(forbiddenError("ACCOUNT_DISABLED", "Account is disabled"));
    }
    return ok(session);
  };
}

export function makeSignOut(deps: { auth: AuthSessionGateway }) {
  return () => deps.auth.signOut();
}
