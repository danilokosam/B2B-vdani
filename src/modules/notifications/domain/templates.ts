import type { EmailContent, NotificationKind, NotificationPayload } from "./notification";

/** Where links point and who signs the e-mail. */
export interface TemplateContext {
  readonly appUrl: string;
  readonly senderName: string;
}

interface Template {
  readonly subject: string;
  readonly greeting?: string;
  readonly paragraphs: readonly string[];
  /** Label/value rows (order number, date, total…); empty values are left out. */
  readonly facts?: readonly (readonly [string, string])[];
  readonly action?: { readonly label: string; readonly path: string };
}

/** "1234.50" → "1.234,50 €", exact (no floating point). Malformed input gives "". */
export function formatEuros(amount: string | undefined): string {
  const match = /^(-?)(\d+)\.(\d{2})$/.exec(amount ?? "");
  if (!match) return "";
  const [, sign, units = "", cents] = match;
  return `${sign}${units.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${cents} €`;
}

/** "2026-12-08" → "martes, 8 de diciembre". Malformed input gives "". */
export function formatLongDate(isoDate: string | undefined): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate ?? "")) return "";
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(date);
}

const v = (payload: NotificationPayload, key: string) => payload[key] ?? "";
const hello = (payload: NotificationPayload) => (v(payload, "contactName") ? `Hola, ${v(payload, "contactName")}:` : "Hola:");

const TEMPLATES: Record<NotificationKind, (p: NotificationPayload) => Template> = {
  REGISTRATION_RECEIVED: (p) => ({
    subject: "Hemos recibido tu solicitud de cuenta",
    greeting: hello(p),
    paragraphs: [
      `Gracias por solicitar una cuenta para ${v(p, "businessName") || "tu negocio"}.`,
      "Revisaremos tus datos y te escribiremos cuando la cuenta esté activa. Hasta entonces no podrás ver el catálogo ni hacer pedidos.",
    ],
  }),
  NEW_REGISTRATION: (p) => ({
    subject: `Nueva solicitud de cuenta: ${v(p, "businessName")}`,
    paragraphs: ["Un negocio ha solicitado una cuenta. Revísala y apruébala o recházala."],
    facts: [
      ["Negocio", v(p, "businessName")],
      ["Contacto", v(p, "contactName")],
      ["Correo", v(p, "email")],
      ["Población", v(p, "city")],
    ],
    action: { label: "Revisar la solicitud", path: v(p, "customerId") ? `/admin/clientes/${v(p, "customerId")}` : "/admin/clientes" },
  }),
  ACCOUNT_APPROVED: (p) => ({
    subject: "Tu cuenta ya está activa",
    greeting: hello(p),
    paragraphs: [
      `La cuenta de ${v(p, "businessName") || "tu negocio"} ya está activa.`,
      "Entra con tu correo y tu contraseña para ver el catálogo con tus precios y hacer pedidos.",
    ],
    action: { label: "Entrar", path: "/acceso" },
  }),
  ACCOUNT_REJECTED: (p) => ({
    subject: "Sobre tu solicitud de cuenta",
    greeting: hello(p),
    paragraphs: [`Hemos revisado la solicitud de ${v(p, "businessName") || "tu negocio"} y por ahora no podemos darla de alta.`, "Si tienes dudas, responde a este correo."],
    facts: [["Motivo", v(p, "reason")]],
  }),
  ORDER_RECEIVED: (p) => ({
    subject: `Hemos recibido tu pedido ${v(p, "orderNumber")}`,
    greeting: hello(p),
    paragraphs: ["Hemos recibido tu pedido. Te avisaremos cuando lo confirmemos."],
    facts: [
      ["Pedido", v(p, "orderNumber")],
      ["Entrega", formatLongDate(v(p, "deliveryDate"))],
      ["Total (IVA incluido)", formatEuros(v(p, "total"))],
    ],
    action: { label: "Ver el pedido", path: `/pedidos/${v(p, "orderId")}` },
  }),
  NEW_ORDER: (p) => ({
    subject: `Nuevo pedido ${v(p, "orderNumber")} de ${v(p, "businessName")}`,
    paragraphs: ["Ha entrado un pedido nuevo pendiente de confirmar."],
    facts: [
      ["Cliente", v(p, "businessName")],
      ["Pedido", v(p, "orderNumber")],
      ["Entrega", formatLongDate(v(p, "deliveryDate"))],
      ["Total (IVA incluido)", formatEuros(v(p, "total"))],
    ],
    action: { label: "Abrir el pedido", path: `/admin/pedidos/${v(p, "orderId")}` },
  }),
  ORDER_CONFIRMED: (p) => ({
    subject: `Pedido ${v(p, "orderNumber")} confirmado`,
    greeting: hello(p),
    paragraphs: ["Hemos confirmado tu pedido y lo prepararemos para la fecha de entrega."],
    facts: [
      ["Pedido", v(p, "orderNumber")],
      ["Entrega", formatLongDate(v(p, "deliveryDate"))],
    ],
    action: { label: "Ver el pedido", path: `/pedidos/${v(p, "orderId")}` },
  }),
  ORDER_CANCELLED: (p) => ({
    subject: `Pedido ${v(p, "orderNumber")} cancelado`,
    greeting: hello(p),
    paragraphs: ["Hemos cancelado tu pedido. Si tienes dudas, responde a este correo."],
    facts: [
      ["Pedido", v(p, "orderNumber")],
      ["Entrega prevista", formatLongDate(v(p, "deliveryDate"))],
      ["Motivo", v(p, "reason")],
    ],
    action: { label: "Ver el pedido", path: `/pedidos/${v(p, "orderId")}` },
  }),
  ORDER_IN_DELIVERY: (p) => ({
    subject: `Tu pedido ${v(p, "orderNumber")} va en camino`,
    greeting: hello(p),
    paragraphs: ["Tu pedido ha salido hoy en el reparto. Recibirás el albarán con la entrega."],
    facts: [["Pedido", v(p, "orderNumber")]],
    action: { label: "Ver el pedido", path: `/pedidos/${v(p, "orderId")}` },
  }),
};

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Plain text and simple HTML (inline styles, no images) for every client. */
export function renderNotification(kind: NotificationKind, payload: NotificationPayload, ctx: TemplateContext): EmailContent {
  const template = TEMPLATES[kind](payload);
  const facts = (template.facts ?? []).filter(([, value]) => value !== "");
  const link = template.action ? `${ctx.appUrl.replace(/\/$/, "")}${template.action.path}` : null;
  const signature = `Un saludo,\n${ctx.senderName}`;
  const footer = "Este es un mensaje automático del portal de pedidos.";

  const text = [
    template.greeting,
    ...template.paragraphs,
    facts.length > 0 ? facts.map(([label, value]) => `${label}: ${value}`).join("\n") : undefined,
    link && template.action ? `${template.action.label}: ${link}` : undefined,
    signature,
    footer,
  ]
    .filter((part): part is string => Boolean(part))
    .join("\n\n");

  const e = escapeHtml;
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#faf6f1;font-family:Arial,Helvetica,sans-serif;color:#3b2a22">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #eadfd3;border-radius:12px">
<tr><td style="background:#3b2a22;color:#fbf3e6;padding:16px 24px;border-radius:12px 12px 0 0;font-weight:bold">${e(ctx.senderName)}</td></tr>
<tr><td style="padding:24px;font-size:15px;line-height:1.5">
${template.greeting ? `<p style="margin:0 0 12px">${e(template.greeting)}</p>` : ""}
${template.paragraphs.map((p) => `<p style="margin:0 0 12px">${e(p)}</p>`).join("\n")}
${
  facts.length > 0
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 16px;font-size:14px">${facts
        .map(([label, value]) => `<tr><td style="padding:2px 16px 2px 0;color:#7a6658">${e(label)}</td><td style="padding:2px 0;font-weight:bold">${e(value)}</td></tr>`)
        .join("")}</table>`
    : ""
}
${link && template.action ? `<p style="margin:16px 0"><a href="${e(link)}" style="display:inline-block;background:#a8412a;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold">${e(template.action.label)}</a></p>` : ""}
<p style="margin:16px 0 0">Un saludo,<br>${e(ctx.senderName)}</p>
</td></tr>
<tr><td style="padding:12px 24px;color:#7a6658;font-size:12px;border-top:1px solid #eadfd3">${e(footer)}</td></tr>
</table></td></tr></table></body></html>`;

  return { subject: template.subject, text, html };
}
