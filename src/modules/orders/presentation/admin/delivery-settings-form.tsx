"use client";

import { useActionState } from "react";
import { TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";
import { WEEKDAY_LABELS } from "../labels";

interface DeliverySettingsFormProps {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly current: {
    readonly deliveryWeekdays: readonly number[];
    readonly cutoffTime: string;
    readonly leadDays: string;
    readonly horizonDays: string;
    readonly minimumOrder: string;
  };
}

export function DeliverySettingsForm({ action, current }: DeliverySettingsFormProps) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  const value = (name: keyof DeliverySettingsFormProps["current"]) => state.values?.[name] ?? String(current[name]);
  const checkedDays = new Set(current.deliveryWeekdays);
  const weekdayError = state.fieldErrors?.deliveryWeekdays;
  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <fieldset className="grid gap-2" aria-describedby={weekdayError ? "weekdays-error" : undefined}>
        <legend className="text-sm font-medium">Días de reparto</legend>
        <div className="flex flex-wrap gap-3">
          {WEEKDAY_LABELS.map((day) => (
            <label key={day.value} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="deliveryWeekdays" value={day.value} defaultChecked={checkedDays.has(day.value)} className="size-4" />
              {day.label}
            </label>
          ))}
        </div>
        {weekdayError ? (
          <p id="weekdays-error" className="text-destructive text-xs">
            {weekdayError}
          </p>
        ) : null}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="cutoffTime"
          type="time"
          label="Hora límite de pedido"
          hint="Los pedidos hechos a partir de esta hora cuentan desde el día siguiente."
          defaultValue={value("cutoffTime")}
          error={state.fieldErrors?.cutoffTime}
        />
        <TextField
          name="leadDays"
          inputMode="numeric"
          label="Días de antelación"
          hint="Días entre el pedido (antes de la hora límite) y la primera entrega posible."
          defaultValue={value("leadDays")}
          error={state.fieldErrors?.leadDays}
        />
        <TextField
          name="horizonDays"
          inputMode="numeric"
          label="Días que se pueden reservar"
          hint="Hasta cuántos días por delante se puede elegir la entrega."
          defaultValue={value("horizonDays")}
          error={state.fieldErrors?.horizonDays}
        />
        <TextField
          name="minimumOrder"
          inputMode="decimal"
          label="Pedido mínimo (€, sin IVA)"
          hint="0 = sin mínimo."
          defaultValue={value("minimumOrder")}
          error={state.fieldErrors?.minimumOrder}
        />
      </div>
      <SubmitButton pendingLabel="Guardando…" className="justify-self-start">
        Guardar ajustes
      </SubmitButton>
    </form>
  );
}
