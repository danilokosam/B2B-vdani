import { describe, expect, it } from "vitest";
import { runSmokeChecks } from "./smoke-checks";

const HEADERS = {
  "content-security-policy": "frame-ancestors 'none'",
  "x-frame-options": "DENY",
  "x-content-type-options": "nosniff",
};

type Reply = { status: number; body?: string; headers?: Record<string, string> };

function site(replies: Record<string, Reply>) {
  const calls: { url: string; method: string }[] = [];
  const fetchFn = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, method: init?.method ?? "GET" });
    const reply = replies[new URL(url).pathname];
    if (!reply) return new Response("not found", { status: 404 });
    return new Response(reply.body ?? "", { status: reply.status, headers: { ...HEADERS, ...reply.headers } });
  }) as typeof fetch;
  return { calls, fetchFn };
}

const healthy: Record<string, Reply> = {
  "/": { status: 200, body: "<h1>Portal mayorista</h1>" },
  "/acceso": { status: 200, body: "Acceder" },
  "/registro": { status: 200, body: "Solicitar cuenta de cliente" },
  "/salud": { status: 200, body: '{"status":"ok"}' },
  "/admin/inicio": { status: 200, body: 'self.__next_f.push("NEXT_REDIRECT;replace;/acceso;307;")' },
};

describe("smoke checks", () => {
  it("pass on a healthy deployment, using only GET requests", async () => {
    const { calls, fetchFn } = site(healthy);
    const results = await runSmokeChecks("https://preview.example", fetchFn);
    expect(results.filter((r) => !r.ok)).toEqual([]);
    expect(calls.every((c) => c.method === "GET")).toBe(true);
  });

  it("fail when the database is unreachable or a page is down", async () => {
    const { fetchFn } = site({ ...healthy, "/salud": { status: 503, body: '{"status":"unavailable"}' }, "/acceso": { status: 500 } });
    const failed = (await runSmokeChecks("https://preview.example", fetchFn)).filter((r) => !r.ok).map((r) => r.name);
    expect(failed).toEqual(expect.arrayContaining(["health", "sign-in page"]));
  });

  it("fail when an admin page answers without sending visitors to sign in", async () => {
    const { fetchFn } = site({ ...healthy, "/admin/inicio": { status: 200, body: "Tu día a día" } });
    const failed = (await runSmokeChecks("https://preview.example", fetchFn)).filter((r) => !r.ok).map((r) => r.name);
    expect(failed).toContain("admin requires sign-in");
  });

  it("fail when security headers are missing", async () => {
    const fetchFn = (async () => new Response("Portal mayorista Acceder Solicitar cuenta de cliente", { status: 200 })) as typeof fetch;
    const failed = (await runSmokeChecks("https://preview.example", fetchFn)).filter((r) => !r.ok).map((r) => r.name);
    expect(failed).toContain("security headers");
  });

  it("report network errors as failures instead of throwing", async () => {
    const fetchFn = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    const results = await runSmokeChecks("https://preview.example", fetchFn);
    expect(results.every((r) => !r.ok)).toBe(true);
  });
});
