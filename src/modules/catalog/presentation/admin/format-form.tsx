"use client";

import { useActionState, type ReactNode } from "react";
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

/** A titled group of fields; a fieldset so screen readers announce the group with each field. */
function FieldGroup({ title, description, first = false, children }: { readonly title: string; readonly description?: string; readonly first?: boolean; readonly children: ReactNode }) {
  // The divider is on a wrapper: a border on the fieldset itself would run through its legend.
  return (
    <div className={first ? undefined : "border-t pt-5"}>
      <fieldset className="grid gap-3">
        <legend className="mb-3 grid gap-0.5">
          <span className="text-sm font-semibold">{title}</span>
          {description ? <span className="text-muted-foreground text-xs font-normal">{description}</span> : null}
        </legend>
        {children}
      </fieldset>
    </div>
  );
}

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
    <form key={fresh ? state.message : "form"} action={formAction} className="grid gap-5" noValidate>
      <FormMessage state={state} />
      <FieldGroup first title="Qué es" description="El nombre que verá el cliente y la unidad en la que pide.">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField id={id("name")} name="name" label="Nombre del formato" placeholder="Paquete 5 unidades" defaultValue={value("name", format?.name ?? "")} error={error("name")} required />
          <SelectField id={id("unit")} name="unit" label="Unidad" options={UNIT_OPTIONS} defaultValue={value("unit", format?.unit ?? "PACKAGE")} error={error("unit")} />
        </div>
      </FieldGroup>
      <FieldGroup title="Cómo se pide" description="La cantidad más pequeña y de cuánto en cuánto se puede pedir. Por ejemplo, mínimo 0,5 e incremento 0,25 permite pedir 0,5 · 0,75 · 1 kg…">
        {/* Three columns only when they fit the decimals labels; otherwise decimals takes its own row. */}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <div className="sm:col-span-2 xl:col-span-1">
            <SelectField id={id("decimals")} name="decimals" label="Decimales" options={DECIMALS_OPTIONS} defaultValue={value("decimals", String(format?.decimals ?? 0))} error={error("decimals")} />
          </div>
          <TextField id={id("minimum")} name="minimum" label="Cantidad mínima" inputMode="decimal" defaultValue={value("minimum", quantityInput(format?.minimumMilli ?? 1000))} error={error("minimum")} required />
          <TextField id={id("step")} name="step" label="Incremento" inputMode="decimal" defaultValue={value("step", quantityInput(format?.stepMilli ?? 1000))} error={error("step")} required />
        </div>
      </FieldGroup>
      <FieldGroup title="Más opciones">
        <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
          <TextField
            id={id("nominalWeight")}
            name="nominalWeight"
            label="Peso nominal en kg (opcional)"
            inputMode="decimal"
            placeholder="0,5"
            hint="Peso aproximado de cada unidad, paquete o caja. El peso real se anota en el albarán; el precio no cambia."
            defaultValue={value("nominalWeight", quantityInput(format?.nominalWeightMilli))}
            error={error("nominalWeight")}
          />
          <TextField
            id={id("sortOrder")}
            name="sortOrder"
            label="Orden"
            inputMode="numeric"
            hint="Los formatos se muestran de menor a mayor número."
            defaultValue={value("sortOrder", String(format?.sortOrder ?? 0))}
            error={error("sortOrder")}
          />
        </div>
        <CheckboxField key={String(available)} id={id("isAvailable")} name="isAvailable" label="Disponible para pedir" defaultChecked={available} />
      </FieldGroup>
      <SubmitButton pendingLabel="Guardando…" className="justify-self-start">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
