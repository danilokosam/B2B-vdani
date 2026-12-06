"use client";

import { useActionState } from "react";
import { SelectField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";
import type { RouteRef } from "../../application/ports";

/** A customer belongs to at most one route; orders use the customer's current route. */
export function CustomerRouteForm({
  action,
  routes,
  currentRouteId,
}: {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly routes: readonly RouteRef[];
  readonly currentRouteId: string | null;
}) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
      <SelectField
        name="routeId"
        label="Ruta de reparto"
        placeholder="Sin ruta"
        options={routes.map((route) => ({ value: route.id, label: route.name }))}
        defaultValue={state.values?.routeId ?? currentRouteId ?? ""}
        error={state.fieldErrors?.routeId}
      />
      <SubmitButton pendingLabel="Guardando…" variant="outline">
        Guardar ruta
      </SubmitButton>
    </form>
  );
}
