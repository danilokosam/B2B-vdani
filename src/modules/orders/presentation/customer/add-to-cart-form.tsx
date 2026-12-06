"use client";

import { useActionState } from "react";
import { FormMessage } from "@/shared/ui/components/form-message";
import { Input } from "@/shared/ui/components/input";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";

interface AddToCartFormProps {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly formatId: string;
  readonly formatName: string;
  /** Suggested quantity (the format's minimum), in Spanish notation. */
  readonly defaultQuantity: string;
  readonly unitShort: string;
}

/** Quantity + "Añadir" for one format. The server validates the quantity against the format's rule. */
export function AddToCartForm({ action, formatId, formatName, defaultQuantity, unitShort }: AddToCartFormProps) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  const inputId = `qty-${formatId}`;
  const error = state.fieldErrors?.quantity;
  return (
    <form action={formAction} className="grid gap-1" noValidate>
      <input type="hidden" name="formatId" value={formatId} />
      <div className="flex items-center gap-2">
        <label htmlFor={inputId} className="sr-only">
          Cantidad de {formatName}
        </label>
        <Input
          id={inputId}
          name="quantity"
          inputMode="decimal"
          autoComplete="off"
          defaultValue={state.values?.quantity ?? defaultQuantity}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className="w-24 text-right"
        />
        <span className="text-muted-foreground text-xs">{unitShort}</span>
        <SubmitButton size="sm" pendingLabel="Añadiendo…">
          Añadir
        </SubmitButton>
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="text-destructive text-xs">
          {error}
        </p>
      ) : (
        <FormMessage state={state} />
      )}
    </form>
  );
}
