"use client";

import { useActionState } from "react";
import { SelectField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";

const OPTIONS = [
  { value: "NOT_VALUED", label: "Sin precios (no valorado)" },
  { value: "VALUED", label: "Con precio unitario e IVA (valorado)" },
];

/** Issuing numbers and freezes the note; afterwards it can only be voided. */
export function IssueNoteForm({
  action,
  defaultValued,
}: {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly defaultValued: boolean;
}) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  return (
    <form
      action={formAction}
      className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"
      onSubmit={(event) => {
        if (!window.confirm("Una vez emitido, el albarán no se puede modificar (solo anular). ¿Emitir ahora?")) event.preventDefault();
      }}
    >
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
      <SelectField
        name="valued"
        label="Tipo de albarán"
        options={OPTIONS}
        hint="El valorado muestra el precio unitario y el IVA de cada línea, sin importes ni totales."
        defaultValue={state.values?.valued ?? (defaultValued ? "VALUED" : "NOT_VALUED")}
        error={state.fieldErrors?.valued}
      />
      <SubmitButton pendingLabel="Emitiendo…">Emitir albarán</SubmitButton>
    </form>
  );
}
