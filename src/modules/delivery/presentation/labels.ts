import type { DeliveryNoteStatus } from "../domain/delivery-note";

/** Spanish UI labels and messages for the delivery module. */
export const NOTE_STATUS_LABELS: Readonly<Record<DeliveryNoteStatus, string>> = {
  DRAFT: "Borrador",
  ISSUED: "Emitido",
  VOIDED: "Anulado",
};

export const DELIVERY_MESSAGES: Readonly<Record<string, string>> = {
  ROUTE_NOT_FOUND: "No se ha encontrado la ruta.",
  ROUTE_NAME_EXISTS: "Ya existe una ruta con ese nombre.",
  ROUTE_INACTIVE: "Esa ruta está desactivada. Actívala antes de asignarle clientes.",
  CUSTOMER_NOT_FOUND: "No se ha encontrado el cliente.",
  ORDER_NOT_FOUND: "No se ha encontrado el pedido.",
  ORDER_NOT_READY_FOR_DELIVERY_NOTE: "El albarán se crea cuando el pedido está en preparación o después (y no si está cancelado).",
  DELIVERY_NOTE_EXISTS: "Este pedido ya tiene un albarán. Anúlalo antes de crear otro.",
  DELIVERY_NOTE_NOT_FOUND: "No se ha encontrado el albarán.",
  DELIVERY_NOTE_NOT_DRAFT: "El albarán ya está emitido y no se puede cambiar. Para corregirlo, anúlalo y crea otro.",
  DELIVERY_NOTE_NOT_ISSUED: "Solo se pueden anular albaranes emitidos.",
  VOID_REASON_REQUIRED: "Indica el motivo de la anulación.",
  COMPANY_DATA_INCOMPLETE: "Faltan datos de la empresa (razón social, CIF y dirección fiscal). Complétalos en Ajustes antes de emitir.",
};
