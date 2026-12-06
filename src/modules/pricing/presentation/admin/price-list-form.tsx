"use client";

import { useActionState } from "react";
import { TextAreaField, TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";

interface PriceListFormProps {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly list?: { readonly name: string; readonly description: string | null };
  readonly submitLabel: string;
}

export function PriceListForm({ action, list, submitLabel }: PriceListFormProps) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  return (
    <form action={formAction} className="grid gap-3" noValidate>
      <FormMessage state={state} />
      <TextField name="name" label="Nombre de la tarifa" defaultValue={state.values?.name ?? list?.name ?? ""} error={state.fieldErrors?.name} required />
      <TextAreaField name="description" label="Descripción (opcional)" defaultValue={state.values?.description ?? list?.description ?? ""} error={state.fieldErrors?.description} />
      <SubmitButton pendingLabel="Guardando…" className="justify-self-start">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
