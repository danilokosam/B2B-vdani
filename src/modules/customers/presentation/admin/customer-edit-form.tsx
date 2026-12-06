"use client";

import { useActionState } from "react";
import { SelectField, TextAreaField, TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";
import type { Customer } from "../../domain/customer";
import { AddressFields } from "../address-fields";
import { BUSINESS_TYPE_OPTIONS } from "../labels";

interface CustomerEditFormProps {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly customer: Customer;
  readonly priceLists: readonly { readonly id: string; readonly name: string }[];
}

export function CustomerEditForm({ action, customer, priceLists }: CustomerEditFormProps) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  const value = (name: string, stored: string | null) => state.values?.[name] ?? stored ?? "";
  const error = (name: string) => state.fieldErrors?.[name];
  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <TextField name="businessName" label="Nombre del negocio" defaultValue={value("businessName", customer.businessName)} error={error("businessName")} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="taxId" label="CIF / NIF / NIE" defaultValue={value("taxId", customer.taxId)} error={error("taxId")} required />
        <SelectField name="businessType" label="Tipo de negocio" options={BUSINESS_TYPE_OPTIONS} defaultValue={value("businessType", customer.businessType)} error={error("businessType")} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="contactName" label="Persona de contacto" defaultValue={value("contactName", customer.contactName)} error={error("contactName")} required />
        <TextField name="phone" type="tel" label="Teléfono" defaultValue={value("phone", customer.phone)} error={error("phone")} required />
      </div>
      <TextField name="email" type="email" label="Correo de contacto" hint="No cambia el correo de acceso del cliente." defaultValue={value("email", customer.email)} error={error("email")} required />
      <AddressFields prefix="billingAddress" legend="Dirección de facturación" state={state} initial={customer.billingAddress} />
      <AddressFields prefix="deliveryAddress" legend="Dirección de entrega" state={state} initial={customer.deliveryAddress} withInstructions />
      <TextField name="estimatedOrderVolume" label="Volumen de pedido estimado" defaultValue={value("estimatedOrderVolume", customer.estimatedOrderVolume)} error={error("estimatedOrderVolume")} />
      <SelectField
        name="priceListId"
        label="Tarifa asignada"
        options={priceLists.map((list) => ({ value: list.id, label: list.name }))}
        placeholder="Sin tarifa"
        defaultValue={value("priceListId", customer.priceListId)}
        error={error("priceListId")}
      />
      <TextAreaField name="notes" label="Notas internas" hint="Solo visibles para administradores." defaultValue={value("notes", customer.notes)} error={error("notes")} />
      <SubmitButton pendingLabel="Guardando…" className="justify-self-start">
        Guardar cambios
      </SubmitButton>
    </form>
  );
}
