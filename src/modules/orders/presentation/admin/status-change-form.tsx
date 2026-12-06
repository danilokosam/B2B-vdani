"use client";

import { useActionState } from "react";
import { SelectField, TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";
import { STATUS_REASON_MAX_LENGTH } from "../../application/inputs";
import type { OrderStatus } from "../../domain/order-status";
import { ORDER_STATUS_LABELS } from "../labels";

/** Only the transitions ADR-0010 allows from the current status are offered; the server checks again. */
export function StatusChangeForm({
  action,
  options,
}: {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly options: readonly OrderStatus[];
}) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  return (
    <form
      action={formAction}
      className="grid gap-3 rounded-lg border p-4 sm:grid-cols-[220px_1fr_auto] sm:items-end"
      onSubmit={(event) => {
        const to = new FormData(event.currentTarget).get("to");
        if (to === "CANCELLED" && !window.confirm("¿Seguro que quieres cancelar este pedido?")) event.preventDefault();
      }}
    >
      <div className="sm:col-span-3">
        <FormMessage state={state} />
      </div>
      <SelectField name="to" label="Nuevo estado" options={options.map((value) => ({ value, label: ORDER_STATUS_LABELS[value] }))} error={state.fieldErrors?.to} />
      <TextField name="reason" label="Motivo (obligatorio para cancelar)" maxLength={STATUS_REASON_MAX_LENGTH} error={state.fieldErrors?.reason} />
      <SubmitButton pendingLabel="Cambiando…">Cambiar estado</SubmitButton>
    </form>
  );
}
