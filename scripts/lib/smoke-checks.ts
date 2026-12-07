/**
 * Non-destructive checks of a deployed environment (M5 task 7): GET requests
 * only, no sign-in, no data written. Safe for staging after every deploy.
 */
export interface SmokeResult {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

interface Check {
  readonly name: string;
  readonly path: string;
  readonly verify: (response: Response, body: string) => string | null;
}

const expectPage = (text: string) => (response: Response, body: string) =>
  response.status !== 200 ? `status ${response.status}` : body.includes(text) ? null : `missing "${text}"`;

const REQUIRED_HEADERS = ["content-security-policy", "x-frame-options", "x-content-type-options"];

const CHECKS: readonly Check[] = [
  { name: "home page", path: "/", verify: expectPage("Portal mayorista") },
  { name: "sign-in page", path: "/acceso", verify: expectPage("Acceder") },
  { name: "registration page", path: "/registro", verify: expectPage("Solicitar cuenta de cliente") },
  {
    name: "health",
    path: "/salud",
    verify: (response, body) => (response.status === 200 && body.includes('"ok"') ? null : `status ${response.status}`),
  },
  {
    // Pages stream, so the redirect to sign-in travels in the body (or as a 307).
    name: "admin requires sign-in",
    path: "/admin/inicio",
    verify: (response, body) =>
      (response.status >= 300 && response.status < 400) || body.includes("NEXT_REDIRECT;replace;/acceso") ? null : "admin page served without a session",
  },
  {
    name: "security headers",
    path: "/",
    verify: (response) => {
      const missing = REQUIRED_HEADERS.filter((name) => !response.headers.has(name));
      return missing.length === 0 ? null : `missing ${missing.join(", ")}`;
    },
  },
];

export async function runSmokeChecks(baseUrl: string, fetchFn: typeof fetch = fetch): Promise<SmokeResult[]> {
  const results: SmokeResult[] = [];
  for (const check of CHECKS) {
    try {
      const response = await fetchFn(new URL(check.path, baseUrl).toString(), {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(20_000),
      });
      const problem = check.verify(response, await response.text());
      results.push({ name: check.name, ok: problem === null, detail: problem ?? "ok" });
    } catch (error) {
      results.push({ name: check.name, ok: false, detail: error instanceof Error ? error.name : "error" });
    }
  }
  return results;
}
