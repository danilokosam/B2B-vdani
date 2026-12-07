import type { BusinessType, CustomerStatus } from "../domain/customer";

/** Spanish UI labels and messages for the customers module. */
export const CUSTOMER_STATUS_LABELS: Readonly<Record<CustomerStatus, string>> = {
  PENDING_APPROVAL: "Pendiente",
  ACTIVE: "Activo",
  REJECTED: "Rechazado",
  DEACTIVATED: "Desactivado",
};

/** What each status means for the business and what the office can do next (customer lifecycle, M1). */
export const CUSTOMER_STATUS_EXPLANATIONS: Readonly<Record<CustomerStatus, string>> = {
  PENDING_APPROVAL:
    "Ha pedido una cuenta y espera tu revisión. Todavía no ve el catálogo ni puede hacer pedidos. Ábrelo para aprobarlo, eligiendo su tarifa, o rechazarlo.",
  ACTIVE: "Cuenta aprobada y con tarifa asignada: ve el catálogo con sus precios y puede hacer pedidos.",
  REJECTED: "Revisaste su solicitud y la rechazaste con un motivo, que el cliente ve al entrar. No puede hacer pedidos y la solicitud no se puede reabrir.",
  DEACTIVATED: "Era un cliente activo y lo desactivaste: ya no puede hacer pedidos, pero su historial se conserva. Puedes reactivarlo cuando quieras.",
};

export const BUSINESS_TYPE_LABELS: Readonly<Record<BusinessType, string>> = {
  RESTAURANT: "Restaurante",
  BAKERY: "Panadería / pastelería",
  GROCERY: "Tienda de alimentación",
  RETAILER: "Comercio minorista",
  DISTRIBUTOR: "Distribuidor",
  OTHER: "Otro",
};

export const BUSINESS_TYPE_OPTIONS = Object.entries(BUSINESS_TYPE_LABELS).map(([value, label]) => ({ value, label }));

export const CUSTOMER_MESSAGES: Readonly<Record<string, string>> = {
  TAX_ID_ALREADY_REGISTERED: "Ya existe un cliente registrado con este CIF/NIF/NIE.",
  EMAIL_ALREADY_REGISTERED: "Ya existe una cuenta con este correo electrónico.",
  WEAK_PASSWORD: "La contraseña no es suficientemente segura.",
  CUSTOMER_NOT_FOUND: "No se ha encontrado el cliente.",
  PRICE_LIST_NOT_FOUND: "La tarifa seleccionada no existe.",
  PRICE_LIST_REQUIRED: "Un cliente activo debe tener una tarifa asignada.",
  REJECTION_REASON_REQUIRED: "Indica el motivo del rechazo.",
  REJECTION_REASON_TOO_LONG: "El motivo es demasiado largo (máximo 500 caracteres).",
  INVALID_STATUS_TRANSITION: "Esta acción no está disponible en el estado actual del cliente.",
  CUSTOMER_STATUS_CHANGED: "Otra persona ha modificado este cliente. Recarga la página.",
  PROFILE_NOT_EDITABLE: "Tu perfil no se puede modificar en el estado actual de la cuenta.",
  ADMIN_ROLE_REQUIRED: "Esta acción es solo para administradores.",
};
