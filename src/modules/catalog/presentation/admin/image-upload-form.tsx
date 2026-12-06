"use client";

import { useActionState } from "react";
import { TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { Label } from "@/shared/ui/components/label";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";

export function ImageUploadForm({ action }: { readonly action: (state: FormState, data: FormData) => Promise<FormState> }) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  return (
    <form key={state.status === "success" ? state.message : "upload"} action={formAction} className="grid gap-3 rounded-lg border p-4">
      <FormMessage state={state} />
      <div className="grid gap-1.5">
        <Label htmlFor="image">Imagen</Label>
        <input id="image" name="image" type="file" accept="image/jpeg,image/png,image/webp" required className="text-sm" />
        <p className="text-muted-foreground text-xs">JPEG, PNG o WebP. Máximo 4 MB.</p>
      </div>
      <TextField name="altText" label="Texto alternativo (opcional)" hint="Describe la imagen para personas que no pueden verla." error={state.fieldErrors?.altText} />
      <SubmitButton pendingLabel="Subiendo…" className="justify-self-start">
        Subir imagen
      </SubmitButton>
    </form>
  );
}
