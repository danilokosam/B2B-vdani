import { describe, expect, it } from "vitest";
import { SECURITY_HEADERS } from "./security-headers";

const header = (name: string) => SECURITY_HEADERS.find((h) => h.key.toLowerCase() === name.toLowerCase())?.value;

describe("security headers", () => {
  it("forbids framing, sniffing and leaking full URLs", () => {
    expect(header("X-Frame-Options")).toBe("DENY");
    expect(header("X-Content-Type-Options")).toBe("nosniff");
    expect(header("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
  });

  it("sets a policy that blocks plugins, foreign forms and base hijacking", () => {
    const csp = header("Content-Security-Policy") ?? "";
    for (const directive of ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"]) {
      expect(csp).toContain(directive);
    }
  });

  it("turns off browser features the portal never uses and enforces HTTPS", () => {
    expect(header("Permissions-Policy")).toContain("camera=()");
    expect(header("Strict-Transport-Security")).toMatch(/^max-age=\d{8,}; includeSubDomains$/);
  });
});
