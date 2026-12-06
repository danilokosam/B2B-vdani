"use client";

import { useActionState } from "react";
import { Quantity } from "@/shared/kernel/quantity";
import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import { TextAreaField, TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";
import { formatQuantity } from "@/shared/ui/lib/money-format";
import { OBSERVATIONS_MAX_LENGTH } from "../../application/inputs";
import type { DraftLine } from "./draft-line";

const quantity = (milli: number) => formatQuantity(Quantity.fromMilli(milli).toDecimalString()).replace(/\./g, "");

/**
 * Records what was actually delivered. Requested quantity, delivered quantity
 * and actual weight are independent (ADR-0019); the order is never changed.
 */
export function DraftNoteForm({
  action,
  lines,
  observations,
  unitShort,
}: {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly lines: readonly DraftLine[];
  readonly observations: string | null;
  readonly unitShort: Readonly<Record<MeasurementUnit, string>>;
}) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  const value = (name: string, stored: string) => state.values?.[name] ?? stored;
  const error = (name: string) => state.fieldErrors?.[name];

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <ul className="divide-y rounded-lg border" aria-label="Líneas del albarán">
        {lines.map((line) => {
          const unit = unitShort[line.unit];
          return (
            <li key={line.id} className="grid gap-2 p-3 sm:grid-cols-[1fr_160px_160px] sm:items-start" data-testid="note-line">
              <div>
                <p className="font-medium">
                  {line.productName} · {line.formatName}
                </p>
                <p className="text-muted-foreground text-xs">
                  Ref. {line.sku} · Pedido: {quantity(line.requestedMilli)} {unit}
                  {line.nominalWeightMilli !== null ? ` · ≈ ${quantity(line.nominalWeightMilli)} kg/${unit}` : ""}
                </p>
              </div>
              <TextField
                id={`delivered-${line.id}`}
                name={`delivered.${line.id}`}
                label={`Entregado (${unit})`}
                inputMode="decimal"
                defaultValue={value(`delivered.${line.id}`, quantity(line.deliveredMilli))}
                error={error(`delivered.${line.id}`)}
              />
              {line.nominalWeightMilli !== null ? (
                <TextField
                  id={`actualWeight-${line.id}`}
                  name={`actualWeight.${line.id}`}
                  label="Peso real (kg)"
                  inputMode="decimal"
                  placeholder="Opcional"
                  defaultValue={value(`actualWeight.${line.id}`, line.actualWeightMilli !== null ? quantity(line.actualWeightMilli) : "")}
                  error={error(`actualWeight.${line.id}`)}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
      <TextAreaField
        name="observations"
        label="Observaciones (opcional)"
        maxLength={OBSERVATIONS_MAX_LENGTH}
        rows={2}
        defaultValue={value("observations", observations ?? "")}
        error={error("observations")}
      />
      <SubmitButton pendingLabel="Guardando…" variant="outline" className="justify-self-start">
        Guardar borrador
      </SubmitButton>
    </form>
  );
}
