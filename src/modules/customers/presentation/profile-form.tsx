"use client";

import { useActionState } from "react";
import { TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";
import type { DeliveryAddress } from "../domain/customer";
import { AddressFields } from "./address-fields";

interface ProfileFormProps {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly profile: { readonly contactName: string; readonly phone: string; readonly deliveryAddress: DeliveryAddress };
}

/** Only the fields a customer may change (contact, phone, delivery address). */
export function ProfileForm({ action, profile }: ProfileFormProps) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  const value = (name: string, stored: string) => state.values?.[name] ?? stored;
  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <TextField name="contactName" label="Persona de contacto" autoComplete="name" defaultValue={value("contactName", profile.contactName)} error={state.fieldErrors?.contactName} required />
      <TextField name="phone" type="tel" label="Teléfono" autoComplete="tel" defaultValue={value("phone", profile.phone)} error={state.fieldErrors?.phone} required />
      <AddressFields prefix="deliveryAddress" legend="Dirección de entrega" state={state} initial={profile.deliveryAddress} withInstructions />
      <SubmitButton pendingLabel="Guardando…">Guardar cambios</SubmitButton>
    </form>
  );
}
