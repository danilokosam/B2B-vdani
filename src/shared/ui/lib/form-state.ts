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
