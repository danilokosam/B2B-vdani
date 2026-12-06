import type { LocalDate } from "@/shared/kernel/local-date";
import type { LineProblem } from "../domain/order";
import type { OrderStatus } from "../domain/order-status";

/** Spanish UI labels and messages for the orders module. */
export const ORDER_STATUS_LABELS: Readonly<Record<OrderStatus, string>> = {
  PENDING: "Pendiente",
  CONFIRMED: "Confirmado",
  PREPARING: "En preparación",
  READY_FOR_DELIVERY: "Listo para reparto",
  IN_DELIVERY: "En reparto",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
};

export const LINE_PROBLEM_LABELS: Readonly<Record<LineProblem, string>> = {
  NOT_IN_CATALOG: "Este producto ya no está en el catálogo. Quítalo del carrito.",
  NOT_AVAILABLE: "No disponible temporalmente. Quítalo del carrito para continuar.",
  NOT_PRICED: "Ya no tiene precio en tu tarifa. Quítalo del carrito.",
  INVALID_QUANTITY: "La cantidad ya no cumple la regla del formato. Corrígela.",
};

export const WEEKDAY_LABELS: readonly { readonly value: number; readonly label: string }[] = [
  { value: 1, label: "Lunes" },
  { value: 2, label: "Martes" },
  { value: 3, label: "Miércoles" },
  { value: 4, label: "Jueves" },
  { value: 5, label: "Viernes" },
  { value: 6, label: "Sábado" },
  { value: 7, label: "Domingo" },
];

export const ORDERS_MESSAGES: Readonly<Record<string, string>> = {
  CUSTOMER_NOT_ACTIVE: "Tu cuenta no está activa. No puedes hacer pedidos.",
  FORMAT_NOT_ORDERABLE: "Este producto no se puede pedir ahora mismo.",
  CART_FULL: "El carrito ha llegado al máximo de 200 productos distintos.",
  CART_LINE_NOT_FOUND: "Este producto ya no está en tu carrito.",
  CART_EMPTY: "Tu carrito está vacío.",
  CART_HAS_INVALID_LINES: "Hay productos en el carrito que no se pueden pedir. Revisa los avisos.",
  CART_CHANGED: "Tu carrito ha cambiado (quizá en otra pestaña). Revisa el pedido y confírmalo de nuevo.",
  DELIVERY_DATE_NOT_AVAILABLE: "Esa fecha de entrega ya no está disponible. Elige otra.",
  MINIMUM_ORDER_NOT_REACHED: "El pedido no llega al importe mínimo.",
  ORDER_NOT_FOUND: "No se ha encontrado el pedido.",
  INVALID_STATUS_TRANSITION: "El pedido ya no se puede cambiar a ese estado.",
  STATUS_CHANGE_NOT_ALLOWED: "Solo puedes cancelar pedidos pendientes. Para otros cambios, contacta con nosotros.",
  CANCELLATION_REASON_REQUIRED: "Indica el motivo de la cancelación.",
  ORDER_STATUS_CHANGED: "El estado del pedido ha cambiado mientras tanto. Recarga la página.",
  BLACKOUT_DATE_EXISTS: "Esa fecha ya está bloqueada.",
  BLACKOUT_DATE_IN_PAST: "No se pueden bloquear fechas pasadas.",
};

const LONG_DATE = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const SHORT_DATE = new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

// A LocalDate has no time zone; formatting it at UTC midnight shows the same calendar day everywhere.
const asUtc = (date: LocalDate) => new Date(`${date.toString()}T00:00:00Z`);

/** "martes, 8 de diciembre de 2026" */
export const formatLongDate = (date: LocalDate): string => LONG_DATE.format(asUtc(date));
/** "mar, 8 dic" */
export const formatShortDate = (date: LocalDate): string => SHORT_DATE.format(asUtc(date));

/** 720 → "12:00" */
export const formatMinutes = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
