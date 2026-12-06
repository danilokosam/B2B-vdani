"use client";

import { useActionState, useState } from "react";
import { SelectField, TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";
import { AddressFields } from "./address-fields";
import { BUSINESS_TYPE_OPTIONS } from "./labels";

type Action = (state: FormState, data: FormData) => Promise<FormState>;

export function RegistrationForm({ action }: { readonly action: Action }) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  const [separateDelivery, setSeparateDelivery] = useState(state.values?.separateDelivery === "on");
  const value = (name: string) => state.values?.[name] ?? "";
  const error = (name: string) => state.fieldErrors?.[name];

  return (
    <form action={formAction} className="grid gap-6" noValidate>
      <FormMessage state={state} />
      <fieldset className="grid gap-4">
        <legend className="sr-only">Datos del negocio</legend>
        <TextField name="businessName" label="Nombre del negocio" autoComplete="organization" defaultValue={value("businessName")} error={error("businessName")} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="taxId" label="CIF / NIF / NIE" autoCapitalize="characters" defaultValue={value("taxId")} error={error("taxId")} required />
          <SelectField name="businessType" label="Tipo de negocio" options={BUSINESS_TYPE_OPTIONS} placeholder="Selecciona…" defaultValue={value("businessType")} error={error("businessType")} required />
        </div>
        <TextField name="contactName" label="Persona de contacto" autoComplete="name" defaultValue={value("contactName")} error={error("contactName")} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="email" type="email" label="Correo electrónico" autoComplete="email" defaultValue={value("email")} error={error("email")} required />
          <TextField name="phone" type="tel" label="Teléfono" autoComplete="tel" defaultValue={value("phone")} error={error("phone")} required />
        </div>
      </fieldset>

      <AddressFields prefix="billingAddress" legend="Dirección de facturación" state={state} />

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="separateDelivery" checked={separateDelivery} onChange={(e) => setSeparateDelivery(e.target.checked)} className="size-4" />
        La dirección de entrega es distinta de la de facturación
      </label>
      {separateDelivery ? <AddressFields prefix="deliveryAddress" legend="Dirección de entrega" state={state} withInstructions /> : null}

      <TextField name="estimatedOrderVolume" label="Volumen de pedido estimado (opcional)" hint="Por ejemplo: 300 € por semana" defaultValue={value("estimatedOrderVolume")} error={error("estimatedOrderVolume")} />
      <TextField name="password" type="password" label="Contraseña" autoComplete="new-password" hint="Mínimo 10 caracteres." error={error("password")} required />

      <SubmitButton pendingLabel="Enviando solicitud…">Enviar solicitud</SubmitButton>
    </form>
  );
}
