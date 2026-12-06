"use client";

import { useActionState } from "react";
import { SelectField, TextAreaField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";

interface CheckoutFormProps {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly cartVersion: number;
  readonly dates: readonly { readonly value: string; readonly label: string }[];
  readonly disabled: boolean;
}

/** Delivery date, notes and confirmation. Prices are not sent: the server recalculates everything. */
export function CheckoutForm({ action, cartVersion, dates, disabled }: CheckoutFormProps) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="cartVersion" value={cartVersion} />
      {dates.length === 0 ? (
        <p role="alert" className="text-destructive text-sm">
          Ahora mismo no hay fechas de entrega disponibles. Contacta con nosotros.
        </p>
      ) : (
        <SelectField
          name="deliveryDate"
          label="Fecha de entrega"
          options={dates}
          defaultValue={state.values?.deliveryDate ?? dates[0]?.value ?? ""}
          error={state.fieldErrors?.deliveryDate}
          className="sm:max-w-sm"
        />
      )}
      <TextAreaField
        name="notes"
        label="Observaciones (opcional)"
        hint="Por ejemplo: horario de entrega, acceso al local…"
        maxLength={500}
        defaultValue={state.values?.notes ?? ""}
        error={state.fieldErrors?.notes}
      />
      <SubmitButton pendingLabel="Enviando pedido…" disabled={disabled || dates.length === 0} className="justify-self-start">
        Confirmar pedido
      </SubmitButton>
    </form>
  );
}
