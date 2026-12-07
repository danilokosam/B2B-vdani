"use client";

import { Building2, Contact, Hash, IdCard, Landmark, Mail, Map as MapIcon, MapPin, MapPinned, Phone, Receipt, Save, ShieldCheck, Store } from "lucide-react";
import { useActionState } from "react";
import { Badge } from "@/shared/ui/components/badge";
import { FormCard } from "@/shared/ui/components/form-card";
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
  fiscalComplete,
}: {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly settings: CompanySettings;
  /** Whether the saved fiscal data is enough to issue delivery notes. */
  readonly fiscalComplete: boolean;
}) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  const value = (name: string, stored: string | null) => state.values?.[name] ?? stored ?? "";
  const error = (name: string) => state.fieldErrors?.[name];
  const address = settings.fiscalAddress;

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <FormCard
        icon={Building2}
        title="Datos fiscales"
        description="La empresa que emite los albaranes."
        badge={fiscalComplete ? <Badge variant="success">Completo</Badge> : <Badge variant="warning">Obligatorio para emitir albaranes</Badge>}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField icon={Building2} name="legalName" label="Razón social" defaultValue={value("legalName", settings.legalName)} error={error("legalName")} />
          <TextField icon={IdCard} name="taxId" label="CIF/NIF" defaultValue={value("taxId", settings.taxId)} error={error("taxId")} />
        </div>
        <TextField icon={MapPin} name="fiscalAddressLine" label="Dirección fiscal" defaultValue={value("fiscalAddressLine", address.line)} error={error("fiscalAddressLine")} />
        <div className="grid gap-3 sm:grid-cols-3">
          <TextField icon={Hash} name="fiscalPostalCode" label="Código postal" inputMode="numeric" defaultValue={value("fiscalPostalCode", address.postalCode)} error={error("fiscalPostalCode")} />
          <TextField icon={MapPinned} name="fiscalCity" label="Municipio" defaultValue={value("fiscalCity", address.city)} error={error("fiscalCity")} />
          <TextField icon={MapIcon} name="fiscalProvince" label="Provincia" defaultValue={value("fiscalProvince", address.province)} error={error("fiscalProvince")} />
        </div>
      </FormCard>

      <FormCard icon={Contact} title="Contacto y registros" description="Opcionales. Si los rellenas, aparecen en la cabecera del albarán.">
        <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
          <TextField icon={Store} name="commercialName" label="Nombre comercial" defaultValue={value("commercialName", settings.commercialName)} error={error("commercialName")} />
          <TextField icon={Phone} name="phone" label="Teléfono" type="tel" defaultValue={value("phone", settings.phone)} error={error("phone")} />
          <TextField
            icon={Mail}
            name="email"
            label="Correo electrónico"
            type="email"
            hint="Aquí llegan los avisos de pedidos y solicitudes de cuenta nuevos."
            defaultValue={value("email", settings.email)}
            error={error("email")}
          />
          <TextField icon={ShieldCheck} name="sanitaryRegistryNumber" label="Registro sanitario (RGSEAA)" defaultValue={value("sanitaryRegistryNumber", settings.sanitaryRegistryNumber)} error={error("sanitaryRegistryNumber")} />
        </div>
        <TextField icon={Landmark} name="mercantileRegistry" label="Inscripción en el Registro Mercantil" defaultValue={value("mercantileRegistry", settings.mercantileRegistry)} error={error("mercantileRegistry")} />
      </FormCard>

      <FormCard icon={Receipt} title="Albarán y precios" description="Cómo se presentan los precios y qué lleva cada albarán.">
        <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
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
        </div>
        <TextAreaField
          name="deliveryNoteLegalText"
          label="Texto legal del albarán"
          hint="Por ejemplo, condiciones de conservación o protección de datos. Sale al pie de cada albarán."
          maxLength={LEGAL_TEXT_MAX_LENGTH}
          rows={3}
          defaultValue={value("deliveryNoteLegalText", settings.deliveryNoteLegalText)}
          error={error("deliveryNoteLegalText")}
        />
      </FormCard>

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingLabel="Guardando…">
          <Save aria-hidden />
          Guardar datos de la empresa
        </SubmitButton>
        <p className="text-muted-foreground text-xs">Los albaranes ya emitidos no cambian.</p>
      </div>
    </form>
  );
}
