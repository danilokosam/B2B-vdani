"use client";

import { useActionState } from "react";
import { Quantity } from "@/shared/kernel/quantity";
import { CheckboxField } from "@/shared/ui/components/checkbox-field";
import { SelectField, TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";
import { formatQuantity } from "@/shared/ui/lib/money-format";
import type { ProductFormat } from "../../domain/product-format";
import { DECIMALS_OPTIONS, UNIT_OPTIONS } from "../labels";

interface FormatFormProps {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly format?: ProductFormat;
  /** Distinguishes field ids when several format forms are on one page. */
  readonly idPrefix: string;
  readonly submitLabel: string;
  /** Clears the form after a successful creation. */
  readonly resetOnSuccess?: boolean;
}

const quantityInput = (milli: number | undefined | null) =>
  milli === undefined || milli === null ? "" : formatQuantity(Quantity.fromMilli(milli).toDecimalString());

/**
 * Minimum and increment are typed as decimals ("0,5") and converted exactly
 * on the server (ADR-0008). Field ids are prefixed; names stay plain so the
 * use case receives the expected shape.
 */
export function FormatForm({ action, format, idPrefix, submitLabel, resetOnSuccess = false }: FormatFormProps) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  const fresh = resetOnSuccess && state.status === "success";
  const value = (name: string, stored: string) => (fresh ? "" : (state.values?.[name] ?? stored));
  const available = state.values && !fresh ? state.values.isAvailable === "on" : (format?.isAvailable ?? true);
  const id = (name: string) => `${idPrefix}-${name}`;
  const error = (name: string) => state.fieldErrors?.[name];

  return (
    <form key={fresh ? state.message : "form"} action={formAction} className="grid gap-3" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField id={id("name")} name="name" label="Nombre del formato" placeholder="Paquete 5 unidades" defaultValue={value("name", format?.name ?? "")} error={error("name")} required />
        <SelectField id={id("unit")} name="unit" label="Unidad" options={UNIT_OPTIONS} defaultValue={value("unit", format?.unit ?? "PACKAGE")} error={error("unit")} />
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <SelectField id={id("decimals")} name="decimals" label="Decimales" options={DECIMALS_OPTIONS} defaultValue={value("decimals", String(format?.decimals ?? 0))} error={error("decimals")} />
        <TextField id={id("minimum")} name="minimum" label="Cantidad mínima" inputMode="decimal" defaultValue={value("minimum", quantityInput(format?.minimumMilli ?? 1000))} error={error("minimum")} required />
        <TextField id={id("step")} name="step" label="Incremento" inputMode="decimal" defaultValue={value("step", quantityInput(format?.stepMilli ?? 1000))} error={error("step")} required />
        <TextField id={id("sortOrder")} name="sortOrder" label="Orden" inputMode="numeric" defaultValue={value("sortOrder", String(format?.sortOrder ?? 0))} error={error("sortOrder")} />
      </div>
      <TextField
        id={id("nominalWeight")}
        name="nominalWeight"
        label="Peso nominal en kg (opcional)"
        inputMode="decimal"
        placeholder="0,5"
        hint="Peso aproximado de cada unidad, paquete o caja. El peso real se anota en el albarán; el precio no cambia."
        defaultValue={value("nominalWeight", quantityInput(format?.nominalWeightMilli))}
        error={error("nominalWeight")}
        className="sm:max-w-40"
      />
      <CheckboxField key={String(available)} id={id("isAvailable")} name="isAvailable" label="Disponible" defaultChecked={available} />
      <SubmitButton pendingLabel="Guardando…" className="justify-self-start">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
