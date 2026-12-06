"use client";

import { useActionState } from "react";
import { TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";
import { VOID_REASON_MAX_LENGTH } from "../../application/inputs";

export function VoidNoteForm({ action }: { readonly action: (state: FormState, data: FormData) => Promise<FormState> }) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  return (
    <form
      action={formAction}
      className="grid gap-3 rounded-lg border p-4"
      onSubmit={(event) => {
        if (!window.confirm("¿Anular este albarán? Seguirá guardado como anulado y podrás crear uno nuevo.")) event.preventDefault();
      }}
    >
      <FormMessage state={state} />
      <TextField name="reason" label="Motivo de la anulación" maxLength={VOID_REASON_MAX_LENGTH} required error={state.fieldErrors?.reason} />
      <SubmitButton variant="destructive" pendingLabel="Anulando…" className="justify-self-start">
        Anular albarán
      </SubmitButton>
    </form>
  );
}
