"use client";

import { useActionState } from "react";
import { FormMessage } from "@/shared/ui/components/form-message";
import { Label } from "@/shared/ui/components/label";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";

export function LogoForm({ action }: { readonly action: (state: FormState, data: FormData) => Promise<FormState> }) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  return (
    <form key={state.status === "success" ? state.message : "logo"} action={formAction} className="grid gap-3">
      <FormMessage state={state} />
      <div className="grid gap-1.5">
        <Label htmlFor="logo">Logotipo</Label>
        <input id="logo" name="logo" type="file" accept="image/png,image/jpeg" required className="text-sm" />
        <p className="text-muted-foreground text-xs">PNG o JPEG, máximo 4 MB. Los albaranes ya emitidos conservan el logotipo con el que se emitieron.</p>
      </div>
      <SubmitButton pendingLabel="Subiendo…" className="justify-self-start">
        Subir logotipo
      </SubmitButton>
    </form>
  );
}
