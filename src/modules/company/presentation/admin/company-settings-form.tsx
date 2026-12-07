"use client";

import { useActionState } from "react";
import { SelectField, TextAreaField, TextField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";
import { LEGAL_TEXT_MAX_LENGTH } from "../../application/inputs";
import { PRICE_DISPLAY_MODES, type CompanySettings } from "../../domain/company-settings";
import { PRICE_DISPLAY_LABELS } from "../labels";

const NOTE_OPTIONS = [
  { value: "NOT_VALUED", label: "Sin precios (no valorado)" },
  { value: "VALUED", label: "Con precio unitario e IVA (valorado)" },
];

/** Supplier data printed on delivery notes and presentation defaults (ADR-0019). */
export function CompanySettingsForm({
  action,
  settings,
}: {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly settings: CompanySettings;
}) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  const value = (name: string, stored: string | null) => state.values?.[name] ?? stored ?? "";
  const error = (name: string) => state.fieldErrors?.[name];
  const address = settings.fiscalAddress;

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <fieldset className="grid gap-3">
        <legend className="mb-1 text-sm font-medium">Datos fiscales (obligatorios para emitir albaranes)</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField name="legalName" label="Razón social" defaultValue={value("legalName", settings.legalName)} error={error("legalName")} />
          <TextField name="taxId" label="CIF/NIF" defaultValue={value("taxId", settings.taxId)} error={error("taxId")} />
        </div>
        <TextField name="fiscalAddressLine" label="Dirección fiscal" defaultValue={value("fiscalAddressLine", address.line)} error={error("fiscalAddressLine")} />
        <div className="grid gap-3 sm:grid-cols-3">
          <TextField name="fiscalPostalCode" label="Código postal" inputMode="numeric" defaultValue={value("fiscalPostalCode", address.postalCode)} error={error("fiscalPostalCode")} />
          <TextField name="fiscalCity" label="Municipio" defaultValue={value("fiscalCity", address.city)} error={error("fiscalCity")} />
          <TextField name="fiscalProvince" label="Provincia" defaultValue={value("fiscalProvince", address.province)} error={error("fiscalProvince")} />
        </div>
      </fieldset>
      <fieldset className="grid gap-3">
        <legend className="mb-1 text-sm font-medium">Otros datos del albarán (opcionales)</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField name="commercialName" label="Nombre comercial" defaultValue={value("commercialName", settings.commercialName)} error={error("commercialName")} />
          <TextField name="sanitaryRegistryNumber" label="Registro sanitario (RGSEAA)" defaultValue={value("sanitaryRegistryNumber", settings.sanitaryRegistryNumber)} error={error("sanitaryRegistryNumber")} />
          <TextField name="phone" label="Teléfono" type="tel" defaultValue={value("phone", settings.phone)} error={error("phone")} />
          <TextField
            name="email"
            label="Correo electrónico"
            type="email"
            hint="Aquí llegan los avisos de pedidos y solicitudes de cuenta nuevos."
            defaultValue={value("email", settings.email)}
            error={error("email")}
          />
        </div>
        <TextField name="mercantileRegistry" label="Inscripción en el Registro Mercantil" defaultValue={value("mercantileRegistry", settings.mercantileRegistry)} error={error("mercantileRegistry")} />
        <TextAreaField
          name="deliveryNoteLegalText"
          label="Texto legal del albarán"
          hint="Por ejemplo, condiciones de conservación o protección de datos."
          maxLength={LEGAL_TEXT_MAX_LENGTH}
          rows={3}
          defaultValue={value("deliveryNoteLegalText", settings.deliveryNoteLegalText)}
          error={error("deliveryNoteLegalText")}
        />
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-1 text-sm font-medium">Presentación</legend>
        <SelectField
          name="priceDisplayMode"
          label="Precios en catálogo, carrito y pedidos"
          options={PRICE_DISPLAY_MODES.map((mode) => ({ value: mode, label: PRICE_DISPLAY_LABELS[mode] }))}
          hint="Solo cambia cómo se muestran; los cálculos no cambian."
          defaultValue={value("priceDisplayMode", settings.priceDisplayMode)}
          error={error("priceDisplayMode")}
        />
        <SelectField
          name="defaultDeliveryNote"
          label="Albarán por defecto"
          options={NOTE_OPTIONS}
          hint="Se puede cambiar en cada albarán al emitirlo."
          defaultValue={value("defaultDeliveryNote", settings.defaultDeliveryNoteValued ? "VALUED" : "NOT_VALUED")}
          error={error("defaultDeliveryNote")}
        />
      </fieldset>
      <SubmitButton pendingLabel="Guardando…" className="justify-self-start">
        Guardar datos de la empresa
      </SubmitButton>
    </form>
  );
}
