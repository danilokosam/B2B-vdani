"use client";

import { useActionState } from "react";
import { TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";

export function BlackoutDateForm({ action }: { readonly action: (state: FormState, data: FormData) => Promise<FormState> }) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  return (
    <form key={state.status === "success" ? state.message : "blackout"} action={formAction} className="grid gap-3" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-[200px_1fr_auto] sm:items-end">
        <TextField name="date" type="date" label="Fecha sin reparto" defaultValue={state.status === "error" ? (state.values?.date ?? "") : ""} error={state.fieldErrors?.date} />
        <TextField name="reason" label="Motivo (opcional)" placeholder="Festivo, vacaciones…" defaultValue={state.status === "error" ? (state.values?.reason ?? "") : ""} error={state.fieldErrors?.reason} />
        <SubmitButton pendingLabel="Añadiendo…">Bloquear fecha</SubmitButton>
      </div>
    </form>
  );
}
