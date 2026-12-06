"use client";

import { useActionState } from "react";
import { FormMessage } from "@/shared/ui/components/form-message";
import { Input } from "@/shared/ui/components/input";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";

interface CartLineFormProps {
  readonly updateAction: (state: FormState, data: FormData) => Promise<FormState>;
  readonly removeAction: (state: FormState, data: FormData) => Promise<FormState>;
  readonly formatId: string;
  readonly label: string;
  readonly quantity: string;
  readonly unitShort: string;
  /** Lines that can no longer be ordered can only be removed. */
  readonly editable: boolean;
}

export function CartLineForm({ updateAction, removeAction, formatId, label, quantity, unitShort, editable }: CartLineFormProps) {
  const [updateState, update] = useActionState(updateAction, IDLE_FORM_STATE);
  const [removeState, remove] = useActionState(removeAction, IDLE_FORM_STATE);
  const inputId = `cart-${formatId}`;
  const error = updateState.fieldErrors?.quantity;
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-center gap-2">
        {editable ? (
          <form action={update} className="flex items-center gap-2" noValidate>
            <input type="hidden" name="formatId" value={formatId} />
            <label htmlFor={inputId} className="sr-only">
              Cantidad de {label}
            </label>
            <Input
              id={inputId}
              name="quantity"
              inputMode="decimal"
              autoComplete="off"
              defaultValue={updateState.values?.quantity ?? quantity}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${inputId}-error` : undefined}
              className="w-24 text-right"
            />
            <span className="text-muted-foreground text-xs">{unitShort}</span>
            <SubmitButton size="sm" variant="outline" pendingLabel="Guardando…">
              Actualizar
            </SubmitButton>
          </form>
        ) : null}
        <form action={remove}>
          <SubmitButton size="sm" variant="ghost" pendingLabel="Quitando…" aria-label={`Quitar ${label}`}>
            Quitar
          </SubmitButton>
        </form>
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="text-destructive text-xs">
          {error}
        </p>
      ) : null}
      {updateState.status === "error" && !error ? <FormMessage state={updateState} /> : null}
      {removeState.status === "error" ? <FormMessage state={removeState} /> : null}
    </div>
  );
}
