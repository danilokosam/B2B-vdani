"use client";

import { useActionState } from "react";
import { FormMessage } from "@/shared/ui/components/form-message";
import { Input } from "@/shared/ui/components/input";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";

export interface PriceGridRow {
  readonly formatId: string;
  readonly productName: string;
  readonly sku: string;
  readonly formatName: string;
  readonly unitLabel: string;
  readonly isAvailable: boolean;
  /** Current net price as typed in Spanish ("12,50"), or "" when not offered. */
  readonly price: string;
}

interface PriceGridProps {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly rows: readonly PriceGridRow[];
  readonly disabled: boolean;
}

/** One input per format, grouped by product; saved together in one transaction. */
export function PriceGrid({ action, rows, disabled }: PriceGridProps) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  if (rows.length === 0) {
    return <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">Todavía no hay formatos de producto que tarifar.</p>;
  }
  const groups = new Map<string, PriceGridRow[]>();
  for (const row of rows) groups.set(`${row.productName}|${row.sku}`, [...(groups.get(`${row.productName}|${row.sku}`) ?? []), row]);

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <p className="text-muted-foreground text-sm">Precios netos en euros, sin IVA. Deja el campo vacío para no ofrecer ese formato con esta tarifa.</p>
      <FormMessage state={state} />
      <fieldset disabled={disabled} className="grid gap-4">
        {[...groups.entries()].map(([key, group]) => (
          <div key={key} role="group" aria-label={`${group[0]?.productName ?? ""} · ${group[0]?.sku ?? ""}`} className="rounded-lg border">
            <p className="bg-muted/50 border-b px-3 py-2 text-sm font-medium">
              {group[0]?.productName} <span className="text-muted-foreground font-normal">· {group[0]?.sku}</span>
            </p>
            <ul className="divide-y">
              {group.map((row) => {
                const field = `prices.${row.formatId}`;
                const error = state.fieldErrors?.[field];
                const inputId = `price-${row.formatId}`;
                return (
                  <li key={row.formatId} className="grid gap-1 px-3 py-2 sm:grid-cols-[1fr_160px] sm:items-center">
                    <label htmlFor={inputId} className="text-sm">
                      {row.formatName} <span className="text-muted-foreground">({row.unitLabel}{row.isAvailable ? "" : ", no disponible"})</span>
                    </label>
                    <div className="grid gap-1">
                      <div className="flex items-center gap-2">
                        {/* What the field showed when loaded: the server applies only edited fields. */}
                        <input type="hidden" name={`original.${row.formatId}`} value={row.price} />
                        <Input
                          id={inputId}
                          name={field}
                          inputMode="decimal"
                          autoComplete="off"
                          defaultValue={state.values?.[field] ?? row.price}
                          aria-invalid={error ? true : undefined}
                          aria-describedby={error ? `${inputId}-error` : undefined}
                          className="text-right"
                        />
                        <span className="text-muted-foreground text-sm">€</span>
                      </div>
                      {error ? (
                        <p id={`${inputId}-error`} className="text-destructive text-xs">
                          {error}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </fieldset>
      {!disabled ? (
        <SubmitButton pendingLabel="Guardando precios…" className="justify-self-start">
          Guardar precios
        </SubmitButton>
      ) : null}
    </form>
  );
}
