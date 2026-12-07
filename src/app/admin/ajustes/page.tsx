import type { Metadata } from "next";
import { Suspense } from "react";
import { issuingIdentity } from "@/modules/company";
import { CompanySettingsForm } from "@/modules/company/presentation/admin/company-settings-form";
import { FormCard } from "@/shared/ui/components/form-card";
import { ImageIcon, Trash2 } from "lucide-react";
import { LogoForm } from "@/modules/company/presentation/admin/logo-form";
import { BlackoutDateForm } from "@/modules/orders/presentation/admin/blackout-date-form";
import { DeliverySettingsForm } from "@/modules/orders/presentation/admin/delivery-settings-form";
import { formatLongDate, formatMinutes } from "@/modules/orders/presentation/labels";
import { getContainer } from "@/server/container";
import { ActionButton } from "@/shared/ui/components/action-button";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/components/alert";
import { PageSkeleton } from "../../_components/page-skeleton";
import { Separator } from "@/shared/ui/components/separator";
import { toPriceInput } from "@/shared/ui/lib/money-format";
import { AppShell } from "../../_components/app-shell";
import { requireAdminPage } from "../../_components/guards";
import {
  addBlackoutDateAction,
  removeBlackoutDateAction,
  removeLogoAction,
  updateCompanySettingsAction,
  updateDeliverySettingsAction,
  uploadLogoAction,
} from "./actions";
import { PageHeader, SectionHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../_components/page-help";

export const metadata: Metadata = { title: "Ajustes" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const session = await requireAdminPage();
  const container = getContainer();
  const [result, companyResult] = await Promise.all([container.orders.getDeliverySettings(session), container.company.getSettings(session)]);
  if (!result.ok) throw new Error(result.error.code);
  if (!companyResult.ok) throw new Error(companyResult.error.code);
  const company = companyResult.value;
  const identity = issuingIdentity(company);
  const { settings, blackoutDates } = result.value;
  const { schedule } = settings;

  return (
    <AppShell session={session}>
      <div className="grid max-w-3xl gap-8">
        <PageHeader title="Ajustes" {...helpFor("/admin/ajustes")} />
        <section aria-labelledby="company" className="grid gap-3">
          <SectionHeader id="company" title="Empresa" description="Los datos que aparecen en los albaranes: nombre, CIF/NIF, dirección y logotipo." />
          {!identity.ok ? (
            <Alert variant="warning">
              <AlertTitle>Faltan datos para emitir albaranes</AlertTitle>
              <AlertDescription>Completa la razón social, el CIF/NIF y la dirección fiscal.</AlertDescription>
            </Alert>
          ) : null}
          <CompanySettingsForm action={updateCompanySettingsAction} settings={company} fiscalComplete={identity.ok} />
          <FormCard as="div" icon={ImageIcon} title="Logotipo" description="Aparece en la cabecera de los albaranes nuevos.">
            {company.logoStorageKey ? (
              <div className="flex flex-wrap items-center gap-4">
                {/* White behind the logo, as on the printed albarán, in light and dark mode. */}
                <div className="grid h-20 w-48 place-items-center rounded-lg border bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- private, session-bound image */}
                  <img src="/admin/ajustes/logo" alt="Logotipo actual" className="max-h-16 max-w-44 object-contain" />
                </div>
                <ActionButton action={removeLogoAction} variant="outline" size="sm" confirmMessage="¿Quitar el logotipo de los nuevos albaranes?">
                  <Trash2 aria-hidden />
                  Quitar logotipo
                </ActionButton>
              </div>
            ) : (
              <div className="text-muted-foreground grid h-20 w-48 place-items-center rounded-lg border border-dashed text-sm">Sin logotipo</div>
            )}
            <LogoForm action={uploadLogoAction} />
          </FormCard>
        </section>
        <Separator />
        <div className="grid gap-1">
          <h2 className="text-xl font-semibold tracking-tight">Reparto</h2>
          <p className="text-muted-foreground text-sm">
            Estas reglas deciden qué fechas de entrega pueden elegir los clientes y el importe mínimo del pedido. Los cambios se aplican al momento.
          </p>
        </div>
        <section aria-labelledby="rules" className="grid gap-3">
          <h3 id="rules" className="text-lg font-medium">
            Reglas de pedido
          </h3>
          <DeliverySettingsForm
            action={updateDeliverySettingsAction}
            current={{
              deliveryWeekdays: schedule.deliveryWeekdays,
              cutoffTime: formatMinutes(schedule.cutoffMinutes),
              leadDays: String(schedule.leadDays),
              horizonDays: String(schedule.horizonDays),
              minimumOrder: toPriceInput(settings.minimumOrder),
            }}
          />
        </section>
        <Separator />
        <section aria-labelledby="blackouts" className="grid gap-3">
          <h3 id="blackouts" className="text-lg font-medium">
            Días sin reparto
          </h3>
          <p className="text-muted-foreground text-sm">Festivos, vacaciones u otros días en los que no se entrega.</p>
          {blackoutDates.length > 0 ? (
            <ul className="divide-y rounded-lg border">
              {blackoutDates.map((blackout) => (
                <li key={blackout.date.toString()} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <span className="first-letter:uppercase">
                    {formatLongDate(blackout.date)}
                    {blackout.reason ? <span className="text-muted-foreground"> · {blackout.reason}</span> : null}
                  </span>
                  <ActionButton action={removeBlackoutDateAction.bind(null, blackout.date.toString())} variant="outline" size="sm">
                    Desbloquear
                  </ActionButton>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">No hay fechas bloqueadas.</p>
          )}
          <BlackoutDateForm action={addBlackoutDateAction} />
        </section>
      </div>
    </AppShell>
  );
}
