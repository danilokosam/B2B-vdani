"use client";

import { useActionState } from "react";
import { CheckboxField } from "@/shared/ui/components/checkbox-field";
import { TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";
import type { Route } from "../../application/ports";

/** Create (no `route`) or edit a delivery route. Ids are prefixed: several forms share the page. */
export function RouteForm({
  action,
  route,
  idPrefix,
  submitLabel,
}: {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly route?: Route;
  readonly idPrefix: string;
  readonly submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  const fresh = !route && state.status === "success";
  const value = (name: string, stored: string) => (fresh ? "" : (state.values?.[name] ?? stored));
  const active = state.values && !fresh ? state.values.isActive === "on" : (route?.isActive ?? true);
  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <form key={fresh ? state.message : "form"} action={formAction} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end" noValidate>
      <div className="sm:col-span-4">
        <FormMessage state={state} />
      </div>
      <TextField id={id("name")} name="name" label="Nombre" maxLength={100} defaultValue={value("name", route?.name ?? "")} error={state.fieldErrors?.name} required />
      <TextField
        id={id("description")}
        name="description"
        label="Descripción (opcional)"
        placeholder="Zonas, días…"
        maxLength={300}
        defaultValue={value("description", route?.description ?? "")}
        error={state.fieldErrors?.description}
      />
      <CheckboxField key={String(active)} id={id("isActive")} name="isActive" label="Activa" defaultChecked={active} />
      <SubmitButton pendingLabel="Guardando…">{submitLabel}</SubmitButton>
    </form>
  );
}
