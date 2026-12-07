import { z } from "zod";

/**
 * Environment contract. Kept free of `process.env` so it can be unit tested;
 * `env.server.ts` and `env.client.ts` apply it to the real environment.
 *
 * Variables needed only by later milestones are optional here and become
 * required in the milestone that starts using them (see .env.example).
 *
 * All configuration is server-only: authentication runs in Server Actions, so
 * no Supabase URL or key is ever shipped to the browser (no NEXT_PUBLIC_*).
 */
const postgresUrl = z
  .string()
  .url()
  .refine((value) => /^postgres(ql)?:\/\//.test(value), { message: "must be a postgres:// or postgresql:// URL" });

const timeZone = z.string().refine(
  (value) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  },
  { message: "must be a valid IANA time zone" },
);

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    APP_URL: z.string().url().default("http://localhost:3000"),
    DATABASE_URL: postgresUrl,
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
    BUSINESS_TIMEZONE: timeZone.default("Europe/Madrid"),
    SUPABASE_URL: z.string().url(),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
    // Privileged key: account creation/deletion through the Auth admin API only.
    SUPABASE_SECRET_KEY: z.string().min(20),
    // Milestone 5: transactional email.
    RESEND_API_KEY: z.string().startsWith("re_").optional(),
    EMAIL_FROM: z.string().email().optional(),
    // Staging only (ADR-0022 §2): every e-mail goes to this address instead. Never set in production.
    EMAIL_REDIRECT_TO: z.string().email().optional(),
  })
  .superRefine((env, ctx) => {
    // Loopback is exempt so the production build can run locally (pnpm start, E2E).
    if (env.NODE_ENV === "production" && !env.APP_URL.startsWith("https://") && !LOOPBACK_HOSTS.has(new URL(env.APP_URL).hostname)) {
      ctx.addIssue({ code: "custom", path: ["APP_URL"], message: "must use https in production" });
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type RawEnv = Readonly<Record<string, string | undefined>>;

/**
 * Raised at startup when configuration is invalid. The message lists variable
 * names and the rule they break, never their values, because values are often
 * secrets and error messages end up in logs.
 */
export class EnvValidationError extends Error {
  constructor(issues: readonly z.core.$ZodIssue[]) {
    const lines = issues.map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    super(`Invalid environment configuration:\n${lines.join("\n")}`);
    this.name = "EnvValidationError";
  }
}

function parseWith<S extends z.ZodType>(schema: S, raw: RawEnv): z.infer<S> {
  // Empty strings in .env files mean "not set".
  const normalized = Object.fromEntries(Object.entries(raw).filter(([, value]) => value !== ""));
  const result = schema.safeParse(normalized, { reportInput: false });
  if (!result.success) throw new EnvValidationError(result.error.issues);
  return result.data;
}

export const parseServerEnv = (raw: RawEnv): ServerEnv => parseWith(serverEnvSchema, raw);
