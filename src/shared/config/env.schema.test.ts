import { describe, expect, it } from "vitest";
import { clientEnvSchema, EnvValidationError, parseClientEnv, parseServerEnv } from "./env.schema";

const VALID_SERVER_ENV = {
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:55322/postgres",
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

  it("reports a missing database URL by name", () => {
    expect(validationMessage(() => parseServerEnv({}))).toContain("DATABASE_URL");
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
      }),
    );
    expect(message).not.toContain("SuperSecretPw123");
    expect(message).not.toContain("leaked-resend-secret");
  });
});

describe("parseClientEnv", () => {
  it("only declares variables that Next.js is allowed to expose to the browser", () => {
    for (const key of Object.keys(clientEnvSchema.shape)) {
      expect(key.startsWith("NEXT_PUBLIC_")).toBe(true);
    }
  });

  it("validates the public Supabase URL when provided", () => {
    expect(validationMessage(() => parseClientEnv({ NEXT_PUBLIC_SUPABASE_URL: "not a url" }))).toContain(
      "NEXT_PUBLIC_SUPABASE_URL",
    );
  });
});
