"use client";

import { useActionState } from "react";
import { SelectField, TextAreaField } from "@/shared/ui/components/form-field";
import { FormMessage } from "@/shared/ui/components/form-message";
import { SubmitButton } from "@/shared/ui/components/submit-button";
import { IDLE_FORM_STATE, type FormState } from "@/shared/ui/lib/form-state";
import type { CustomerStatus } from "../../domain/customer";

type Action = (state: FormState, data: FormData) => Promise<FormState>;

interface CustomerStatusActionsProps {
  readonly status: CustomerStatus;
  readonly currentPriceListId: string | null;
  readonly priceLists: readonly { readonly id: string; readonly name: string }[];
  readonly approve: Action;
  readonly reject: Action;
  readonly deactivate: Action;
  readonly reactivate: Action;
}

/** Only the transitions allowed from the current status are offered (the server re-checks them). */
export function CustomerStatusActions(props: CustomerStatusActionsProps) {
  const [approveState, approve] = useActionState(props.approve, IDLE_FORM_STATE);
  const [rejectState, reject] = useActionState(props.reject, IDLE_FORM_STATE);
  const [deactivateState, deactivate] = useActionState(props.deactivate, IDLE_FORM_STATE);
  const [reactivateState, reactivate] = useActionState(props.reactivate, IDLE_FORM_STATE);

  if (props.status === "PENDING_APPROVAL") {
    return (
      <div className="grid gap-6 md:grid-cols-2">
        <form action={approve} className="grid content-start gap-3 rounded-lg border p-4">
          <h3 className="font-medium">Aprobar solicitud</h3>
          <FormMessage state={approveState} />
          <SelectField
            name="priceListId"
            label="Tarifa"
            options={props.priceLists.map((list) => ({ value: list.id, label: list.name }))}
            placeholder="Selecciona una tarifa…"
            defaultValue={props.currentPriceListId ?? ""}
            error={approveState.fieldErrors?.priceListId}
            required
          />
          <SubmitButton pendingLabel="Aprobando…">Aprobar</SubmitButton>
        </form>
        <form action={reject} className="grid content-start gap-3 rounded-lg border p-4">
          <h3 className="font-medium">Rechazar solicitud</h3>
          <FormMessage state={rejectState} />
          <TextAreaField name="reason" label="Motivo del rechazo" hint="El cliente verá este motivo." maxLength={500} error={rejectState.fieldErrors?.reason} required />
          <SubmitButton variant="destructive" pendingLabel="Rechazando…">
            Rechazar
          </SubmitButton>
        </form>
      </div>
    );
  }

  if (props.status === "ACTIVE") {
    return (
      <form action={deactivate} className="grid gap-3 rounded-lg border p-4">
        <p className="text-sm">El cliente perderá el acceso a su área privada. Sus datos se conservan.</p>
        <FormMessage state={deactivateState} />
        <SubmitButton variant="destructive" pendingLabel="Desactivando…" className="justify-self-start">
          Desactivar cliente
        </SubmitButton>
      </form>
    );
  }

  if (props.status === "DEACTIVATED") {
    return (
      <form action={reactivate} className="grid gap-3 rounded-lg border p-4">
        <FormMessage state={reactivateState} />
        <SubmitButton pendingLabel="Reactivando…" className="justify-self-start">
          Reactivar cliente
        </SubmitButton>
      </form>
    );
  }

  return <p className="text-muted-foreground text-sm">La solicitud fue rechazada. No hay acciones disponibles.</p>;
}
