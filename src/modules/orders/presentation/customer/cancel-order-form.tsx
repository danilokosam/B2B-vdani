"use client";

import { useActionState } from "react";
import { TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";

export function CancelOrderForm({ action }: { readonly action: (state: FormState, data: FormData) => Promise<FormState> }) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  return (
    <form
      action={formAction}
      className="grid gap-3 rounded-lg border p-4"
      onSubmit={(event) => {
        if (!window.confirm("¿Seguro que quieres cancelar este pedido?")) event.preventDefault();
      }}
    >
      <FormMessage state={state} />
      <TextField name="reason" label="Motivo de la cancelación (opcional)" maxLength={500} error={state.fieldErrors?.reason} />
      <SubmitButton variant="destructive" pendingLabel="Cancelando…" className="justify-self-start">
        Cancelar pedido
      </SubmitButton>
    </form>
  );
}
