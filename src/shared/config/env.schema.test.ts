import { describe, expect, it } from "vitest";
import { EnvValidationError, parseServerEnv, serverEnvSchema } from "./env.schema";

const VALID_SERVER_ENV = {
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:55322/postgres",
  SUPABASE_URL: "http://127.0.0.1:55321",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local_test_key_0000",
  SUPABASE_SECRET_KEY: "sb_secret_local_test_key_000000000",
};

const validationMessage = (fn: () => unknown): string => {
  try {
    fn();
  } catch (error) {
    if (error instanceof EnvValidationError) return error.message;
    throw error;
  }
  throw new Error("expected an EnvValidationError");
};

describe("parseServerEnv", () => {
  it("applies documented defaults to a minimal valid environment", () => {
    const env = parseServerEnv(VALID_SERVER_ENV);
    expect(env.NODE_ENV).toBe("development");
    expect(env.BUSINESS_TIMEZONE).toBe("Europe/Madrid");
    expect(env.DATABASE_POOL_MAX).toBe(5);
    expect(env.APP_URL).toBe("http://localhost:3000");
  });

  it("reports every missing required variable by name", () => {
    const message = validationMessage(() => parseServerEnv({}));
    for (const name of ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"]) {
      expect(message).toContain(name);
    }
  });

  it("rejects non-PostgreSQL database URLs", () => {
    expect(validationMessage(() => parseServerEnv({ DATABASE_URL: "mysql://u:p@host/db" }))).toContain("DATABASE_URL");
  });

  it("rejects unknown time zones", () => {
    const message = validationMessage(() => parseServerEnv({ ...VALID_SERVER_ENV, BUSINESS_TIMEZONE: "Mars/Olympus" }));
    expect(message).toContain("BUSINESS_TIMEZONE");
  });

  it("coerces and bounds the pool size", () => {
    expect(parseServerEnv({ ...VALID_SERVER_ENV, DATABASE_POOL_MAX: "10" }).DATABASE_POOL_MAX).toBe(10);
    expect(validationMessage(() => parseServerEnv({ ...VALID_SERVER_ENV, DATABASE_POOL_MAX: "0" }))).toContain(
      "DATABASE_POOL_MAX",
    );
  });

  it("requires HTTPS for the public URL in production", () => {
    const message = validationMessage(() =>
      parseServerEnv({ ...VALID_SERVER_ENV, NODE_ENV: "production", APP_URL: "http://portal.example.com" }),
    );
    expect(message).toContain("APP_URL");
    expect(
      parseServerEnv({ ...VALID_SERVER_ENV, NODE_ENV: "production", APP_URL: "https://portal.example.com" }).APP_URL,
    ).toBe("https://portal.example.com");
  });

  it("allows plain http in production only for a loopback host (local production build, E2E)", () => {
    const production = { ...VALID_SERVER_ENV, NODE_ENV: "production" };
    expect(parseServerEnv({ ...production, APP_URL: "http://localhost:3100" }).APP_URL).toBe("http://localhost:3100");
    expect(parseServerEnv({ ...production, APP_URL: "http://127.0.0.1:3100" }).APP_URL).toBe("http://127.0.0.1:3100");
    expect(validationMessage(() => parseServerEnv({ ...production, APP_URL: "http://localhost.example.com" }))).toContain(
      "APP_URL",
    );
  });

  it("validates the Resend API key format when provided", () => {
    expect(validationMessage(() => parseServerEnv({ ...VALID_SERVER_ENV, RESEND_API_KEY: "nope" }))).toContain(
      "RESEND_API_KEY",
    );
  });

  it("never echoes secret values in validation errors", () => {
    const message = validationMessage(() =>
      parseServerEnv({
        DATABASE_URL: "mysql://admin:SuperSecretPw123@db.example.com/prod",
        RESEND_API_KEY: "leaked-resend-secret",
        SUPABASE_SECRET_KEY: "x",
        SUPABASE_URL: "http://127.0.0.1:55321",
      }),
    );
    expect(message).not.toContain("SuperSecretPw123");
    expect(message).not.toContain("leaked-resend-secret");
  });
});

describe("serverEnvSchema", () => {
  it("never declares NEXT_PUBLIC_ variables: no configuration is shipped to the browser", () => {
    for (const key of Object.keys(serverEnvSchema.shape)) {
      expect(key.startsWith("NEXT_PUBLIC_")).toBe(false);
    }
  });
});
