"use client";

import { Upload } from "lucide-react";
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
        <Label htmlFor="logo">Nuevo logotipo</Label>
        <input
          id="logo"
          name="logo"
          type="file"
          accept="image/png,image/jpeg"
          required
          className="text-muted-foreground file:bg-muted file:text-foreground hover:file:bg-muted/70 text-sm file:mr-3 file:cursor-pointer file:rounded-md file:border file:px-3 file:py-1.5 file:text-sm file:font-medium"
        />
        <p className="text-muted-foreground text-xs">PNG o JPEG, máximo 4 MB. Los albaranes ya emitidos conservan el logotipo con el que se emitieron.</p>
      </div>
      <SubmitButton pendingLabel="Subiendo…" variant="outline" className="justify-self-start">
        <Upload aria-hidden />
        Subir logotipo
      </SubmitButton>
    </form>
  );
}
