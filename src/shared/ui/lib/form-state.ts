import type { AppError, AppErrorKind } from "@/shared/kernel/errors";

/** State returned by Server Actions to their forms (useActionState). Messages are Spanish. */
export interface FormState {
  readonly status: "idle" | "error" | "success";
  readonly message?: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
  /** Submitted values, to refill the form after an error. */
  readonly values?: Readonly<Record<string, string>>;
}

export const IDLE_FORM_STATE: FormState = { status: "idle" };

/** Spanish messages for the stable issue codes produced by input schemas. */
const FIELD_ISSUE_MESSAGES: Record<string, string> = {
  required: "Este campo es obligatorio.",
  too_short: "Es demasiado corto.",
  too_long: "Es demasiado largo.",
  invalid_email: "Introduce un correo electrónico válido.",
  invalid_phone: "Introduce un teléfono válido (por ejemplo +34 600 000 000).",
  invalid_tax_id: "El CIF/NIF/NIE no es válido.",
  invalid_postal_code: "El código postal debe tener 5 dígitos.",
  invalid_option: "Selecciona una opción válida.",
  invalid_id: "Selecciona una opción válida.",
  invalid_type: "Valor no válido.",
  invalid_sku: "Usa de 1 a 40 letras, números, puntos, guiones o guiones bajos (sin espacios).",
  invalid_quantity_format: "Introduce un número (por ejemplo 0,5).",
  quantity_precision_exceeded: "Tiene más decimales de los permitidos para este formato.",
  invalid_quantity_decimals: "Selecciona entre 0 y 3 decimales.",
  invalid_quantity_step: "El incremento debe ser mayor que cero y respetar los decimales permitidos.",
  invalid_quantity_minimum: "El mínimo debe ser mayor que cero y múltiplo del incremento.",
  invalid_price: "Introduce un precio válido (por ejemplo 12,50).",
  price_must_be_positive: "El precio debe ser mayor que cero.",
  price_too_high: "El precio es demasiado alto. Revisa la coma decimal.",
  quantity_below_minimum: "Es menos que la cantidad mínima de este formato.",
  quantity_step_mismatch: "La cantidad debe ir de incremento en incremento (mira la regla del formato).",
  quantity_too_large: "La cantidad es demasiado grande. Revisa el número.",
  invalid_date: "Introduce una fecha válida.",
  invalid_time: "Introduce una hora válida (por ejemplo 12:00).",
  out_of_range: "El valor está fuera del rango permitido.",
  invalid_amount: "Introduce un importe válido, cero o mayor (por ejemplo 50,00).",
  invalid_delivery_weekdays: "Marca al menos un día de reparto.",
  invalid_cutoff_time: "Introduce una hora válida (por ejemplo 12:00).",
  invalid_lead_days: "Usa entre 0 y 14 días.",
  invalid_horizon_days: "Usa entre 1 y 90 días, y no menos que los días de antelación.",
  invalid_nominal_weight: "Introduce un peso en kg mayor que cero y de hasta 1.000 kg (por ejemplo 0,5).",
  nominal_weight_not_allowed: "El peso nominal solo se usa en formatos por unidad, paquete o caja.",
  invalid_actual_weight: "Introduce el peso real en kg, mayor que cero y con hasta 3 decimales (por ejemplo 4,68).",
  actual_weight_not_allowed: "El peso real solo se anota en formatos con peso nominal y cuando se entrega algo.",
};

const KIND_MESSAGES: Record<AppErrorKind, string> = {
  validation: "Revisa los campos marcados.",
  business_rule: "No se puede realizar esta acción en el estado actual.",
  not_found: "No se ha encontrado el elemento solicitado.",
  conflict: "Los datos han cambiado o ya existen. Revisa la información.",
  unauthenticated: "Inicia sesión para continuar.",
  forbidden: "No tienes permiso para realizar esta acción.",
};

export const UNEXPECTED_ERROR_MESSAGE = "Ha ocurrido un error inesperado. Inténtalo de nuevo en unos minutos.";

export function failure(
  error: AppError,
  codeMessages: Readonly<Record<string, string>>,
  values?: Readonly<Record<string, string>>,
): FormState {
  const fieldErrors =
    error.code === "INVALID_INPUT" && error.details
      ? Object.fromEntries(
          Object.entries(error.details).map(([field, issue]) => [field, FIELD_ISSUE_MESSAGES[String(issue)] ?? "Valor no válido."]),
        )
      : undefined;
  return {
    status: "error",
    message: codeMessages[error.code] ?? KIND_MESSAGES[error.kind],
    ...(fieldErrors ? { fieldErrors } : {}),
    ...(values ? { values } : {}),
  };
}

export const success = (message: string): FormState => ({ status: "success", message });
