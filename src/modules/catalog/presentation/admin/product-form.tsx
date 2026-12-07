"use client";

import { useActionState } from "react";
import { CheckboxField } from "@/shared/ui/components/checkbox-field";
import { SelectField, TextAreaField, TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";
import type { Product } from "../../domain/product";
import { VAT_OPTIONS } from "../labels";

interface ProductFormProps {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly product?: Product;
  readonly submitLabel: string;
}

export function ProductForm({ action, product, submitLabel }: ProductFormProps) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  const value = (name: string, stored: string | null | undefined) => state.values?.[name] ?? stored ?? "";
  // After a failed submission the checkbox reflects what was sent, not the stored value.
  const available = state.values ? state.values.isAvailable === "on" : (product?.isAvailable ?? true);
  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
        <TextField name="sku" label="Referencia (SKU)" data-tour="sku" autoCapitalize="characters" defaultValue={value("sku", product?.sku)} error={state.fieldErrors?.sku} required />
        <TextField name="name" label="Nombre" defaultValue={value("name", product?.name)} error={state.fieldErrors?.name} required />
      </div>
      <TextAreaField name="description" label="Descripción (opcional)" defaultValue={value("description", product?.description)} error={state.fieldErrors?.description} />
      <SelectField
        name="vatRateBp"
        label="IVA"
        data-tour="vat"
        options={VAT_OPTIONS}
        defaultValue={value("vatRateBp", product ? String(product.vatRateBp) : "1000")}
        error={state.fieldErrors?.vatRateBp}
        className="sm:max-w-48"
      />
      <CheckboxField key={String(available)} name="isAvailable" label="Disponible para pedidos" data-tour="available" defaultChecked={available} />
      <SubmitButton pendingLabel="Guardando…" className="justify-self-start">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
