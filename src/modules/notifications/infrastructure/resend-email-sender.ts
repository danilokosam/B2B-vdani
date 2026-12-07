import type { EmailSender, OutgoingEmail, SendOutcome } from "../application/ports";

const RESEND_ENDPOINT = "https://api.resend.com/emails";
/** A slow provider must not hold the request that placed the order for long. */
const TIMEOUT_MS = 10_000;

/** Display names go into a header: no quotes, angle brackets or line breaks. */
const safeName = (name: string) => name.replace(/["<>@\r\n]/g, " ").replace(/\s+/g, " ").trim() || "Portal";

/**
 * Resend over its HTTP API (ADR-0011), without the SDK: one POST is all we
 * need. Errors become stable codes; the provider's message (which may echo
 * addresses) is never stored or logged.
 */
export class ResendEmailSender implements EmailSender {
  constructor(
    private readonly options: { readonly apiKey: string; readonly from: string; readonly fetchFn?: typeof fetch },
  ) {}

  async send(email: OutgoingEmail): Promise<SendOutcome> {
    const fetchFn = this.options.fetchFn ?? fetch;
    try {
      const response = await fetchFn(RESEND_ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.options.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: `"${safeName(email.fromName)}" <${this.options.from}>`,
          to: [email.to],
          subject: email.subject,
          text: email.text,
          html: email.html,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) return { ok: false, code: `RESEND_HTTP_${response.status}` };
      const body = (await response.json().catch(() => ({}))) as { id?: unknown };
      return { ok: true, providerId: typeof body.id === "string" ? body.id : null };
    } catch {
      return { ok: false, code: "RESEND_UNREACHABLE" };
    }
  }
}

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Staging without a domain (ADR-0022 §2): every e-mail goes to one test
 * address, stating who it was meant for. Never configured in production.
 */
export class RedirectingEmailSender implements EmailSender {
  constructor(
    private readonly inner: EmailSender,
    private readonly redirectTo: string,
  ) {}

  send(email: OutgoingEmail): Promise<SendOutcome> {
    const note = `Entorno de pruebas. Destinatario original: ${email.to}`;
    const banner = `<p style="margin:0;padding:8px 12px;background:#fff3cd;font-family:Arial,sans-serif;font-size:13px">${escapeHtml(note)}</p>`;
    const html = /<body[^>]*>/.test(email.html)
      ? email.html.replace(/<body([^>]*)>/, (_match, attributes: string) => `<body${attributes}>${banner}`)
      : `${banner}${email.html}`;
    return this.inner.send({ ...email, to: this.redirectTo, subject: `[Prueba] ${email.subject}`, text: `${note}\n\n${email.text}`, html });
  }
}
