import { describe, expect, it } from "vitest";
import { RedirectingEmailSender, ResendEmailSender } from "./resend-email-sender";

const email = { to: "cliente@x.example", fromName: "La Montaña Paisa", subject: "Pedido confirmado", text: "Hola", html: "<p>Hola</p>" };

function fakeFetch(response: { status: number; body?: unknown } | Error) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    if (response instanceof Error) throw response;
    return new Response(JSON.stringify(response.body ?? {}), { status: response.status });
  };
  return { calls, fetchFn: fetchFn as typeof fetch };
}

describe("ResendEmailSender", () => {
  it("posts the e-mail to Resend with the key and the configured address", async () => {
    const { calls, fetchFn } = fakeFetch({ status: 200, body: { id: "re-123" } });
    const sender = new ResendEmailSender({ apiKey: "re_test", from: "pedidos@empresa.example", fetchFn });
    expect(await sender.send(email)).toEqual({ ok: true, providerId: "re-123" });
    expect(calls[0]?.url).toBe("https://api.resend.com/emails");
    expect(new Headers(calls[0]?.init.headers).get("authorization")).toBe("Bearer re_test");
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
      from: '"La Montaña Paisa" <pedidos@empresa.example>',
      to: ["cliente@x.example"],
      subject: "Pedido confirmado",
      text: "Hola",
      html: "<p>Hola</p>",
    });
  });

  it("returns stable codes for refusals and network errors", async () => {
    const refused = new ResendEmailSender({ apiKey: "re_test", from: "a@b.example", fetchFn: fakeFetch({ status: 422, body: { message: "invalid to" } }).fetchFn });
    expect(await refused.send(email)).toEqual({ ok: false, code: "RESEND_HTTP_422" });
    const down = new ResendEmailSender({ apiKey: "re_test", from: "a@b.example", fetchFn: fakeFetch(new TypeError("fetch failed")).fetchFn });
    expect(await down.send(email)).toEqual({ ok: false, code: "RESEND_UNREACHABLE" });
  });

  it("strips characters that would break the sender name", async () => {
    const { calls, fetchFn } = fakeFetch({ status: 200, body: { id: "x" } });
    await new ResendEmailSender({ apiKey: "re_test", from: "a@b.example", fetchFn }).send({ ...email, fromName: 'Evil" <x@y>\r\nBcc:' });
    expect(JSON.parse(String(calls[0]?.init.body)).from).toBe('"Evil x y Bcc:" <a@b.example>');
  });
});

describe("RedirectingEmailSender (staging)", () => {
  it("sends everything to one address and says who it was for", async () => {
    const sent: (typeof email)[] = [];
    const inner = { send: async (e: typeof email) => (sent.push(e), { ok: true as const, providerId: null }) };
    await new RedirectingEmailSender(inner, "pruebas@dueno.example").send(email);
    expect(sent[0]?.to).toBe("pruebas@dueno.example");
    expect(sent[0]?.subject).toBe("[Prueba] Pedido confirmado");
    expect(sent[0]?.text.startsWith("Entorno de pruebas. Destinatario original: cliente@x.example")).toBe(true);
    expect(sent[0]?.html).toContain("cliente@x.example");
  });
});
