import type { NotificationKind, NotificationStatus } from "../domain/notification";

/** Spanish UI labels and messages for the notifications module. */
export const NOTIFICATION_KIND_LABELS: Readonly<Record<NotificationKind, string>> = {
  REGISTRATION_RECEIVED: "Solicitud recibida (al cliente)",
  NEW_REGISTRATION: "Nueva solicitud (a la oficina)",
  ACCOUNT_APPROVED: "Cuenta aprobada",
  ACCOUNT_REJECTED: "Cuenta rechazada",
  ORDER_RECEIVED: "Pedido recibido (al cliente)",
  NEW_ORDER: "Nuevo pedido (a la oficina)",
  ORDER_CONFIRMED: "Pedido confirmado",
  ORDER_CANCELLED: "Pedido cancelado",
  ORDER_IN_DELIVERY: "Pedido en reparto",
};

export const NOTIFICATION_STATUS_LABELS: Readonly<Record<NotificationStatus, string>> = {
  PENDING: "Enviando",
  SENT: "Enviado",
  FAILED: "Fallido",
  SKIPPED: "No enviado",
};

/** Plain explanations of the stored codes, so the office knows what to do. */
export function explainNotificationCode(code: string | null): string | null {
  if (!code) return null;
  if (code === "EMAIL_NOT_CONFIGURED") return "El envío de correos no está configurado en este entorno.";
  if (code === "OFFICE_EMAIL_MISSING") return "Falta el correo de la empresa en Ajustes.";
  if (code === "RESEND_UNREACHABLE") return "No se pudo contactar con el servicio de correo. Reinténtalo más tarde.";
  if (code === "RESEND_HTTP_401" || code === "RESEND_HTTP_403") return "El servicio de correo rechazó la clave o el remitente. Revisa la configuración.";
  if (code === "RESEND_HTTP_422") return "El servicio de correo rechazó el mensaje (dirección no válida o no permitida).";
  if (code === "RESEND_HTTP_429") return "Se han enviado demasiados correos seguidos. Reinténtalo en unos minutos.";
  if (code.startsWith("RESEND_HTTP_5")) return "El servicio de correo tuvo un fallo temporal. Reinténtalo.";
  return "El servicio de correo no aceptó el mensaje.";
}

export const NOTIFICATION_MESSAGES: Readonly<Record<string, string>> = {
  NOTIFICATION_NOT_FOUND: "No se ha encontrado el correo.",
  NOTIFICATION_NOT_RETRYABLE: "Solo se pueden reintentar los correos fallidos.",
  EMAIL_NOT_CONFIGURED: "El envío de correos no está configurado en este entorno.",
};
