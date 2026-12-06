import { TextField } from "@/shared/ui/components/form-field";
import type { FormState } from "@/shared/ui/lib/form-state";
import type { DeliveryAddress, PostalAddress } from "../domain/customer";

interface AddressFieldsProps {
  readonly prefix: "billingAddress" | "deliveryAddress";
  readonly legend: string;
  readonly state: FormState;
  readonly initial?: PostalAddress | DeliveryAddress | undefined;
  readonly withInstructions?: boolean;
}

/** Postal address fieldset; field names are dotted ("billingAddress.city") for nested input. */
export function AddressFields({ prefix, legend, state, initial, withInstructions = false }: AddressFieldsProps) {
  const field = (key: string) => `${prefix}.${key}`;
  const value = (key: keyof DeliveryAddress) => {
    const submitted = state.values?.[field(key)];
    if (submitted !== undefined) return submitted;
    const stored = initial ? (initial as Partial<DeliveryAddress>)[key] : undefined;
    return stored ?? "";
  };
  return (
    <fieldset className="grid gap-4 rounded-lg border p-4">
      <legend className="px-1 text-sm font-medium">{legend}</legend>
      <TextField name={field("line")} label="Dirección" autoComplete={`${prefix === "billingAddress" ? "billing" : "shipping"} street-address`} defaultValue={value("line")} error={state.fieldErrors?.[field("line")]} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name={field("postalCode")} label="Código postal" inputMode="numeric" autoComplete="postal-code" defaultValue={value("postalCode")} error={state.fieldErrors?.[field("postalCode")]} required />
        <TextField name={field("city")} label="Ciudad" autoComplete="address-level2" defaultValue={value("city")} error={state.fieldErrors?.[field("city")]} required />
      </div>
      <TextField name={field("province")} label="Provincia" autoComplete="address-level1" defaultValue={value("province")} error={state.fieldErrors?.[field("province")]} required />
      {withInstructions ? (
        <TextField name={field("instructions")} label="Indicaciones para la entrega (opcional)" defaultValue={value("instructions")} error={state.fieldErrors?.[field("instructions")]} />
      ) : null}
    </fieldset>
  );
}
