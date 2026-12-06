import type { Metadata } from "next";
import { Suspense } from "react";
import { BlackoutDateForm } from "@/modules/orders/presentation/admin/blackout-date-form";
import { DeliverySettingsForm } from "@/modules/orders/presentation/admin/delivery-settings-form";
import { formatLongDate, formatMinutes } from "@/modules/orders/presentation/labels";
import { getContainer } from "@/server/container";
import { ActionButton } from "@/shared/ui/components/action-button";
import { PageSkeleton } from "@/shared/ui/components/page-skeleton";
import { Separator } from "@/shared/ui/components/separator";
import { toPriceInput } from "@/shared/ui/lib/money-format";
import { AppShell } from "../../_components/app-shell";
import { requireAdminPage } from "../../_components/guards";
import { addBlackoutDateAction, removeBlackoutDateAction, updateDeliverySettingsAction } from "./actions";

export const metadata: Metadata = { title: "Ajustes de reparto" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const session = await requireAdminPage();
  const result = await getContainer().orders.getDeliverySettings(session);
  if (!result.ok) throw new Error(result.error.code);
  const { settings, blackoutDates } = result.value;
  const { schedule } = settings;

  return (
    <AppShell session={session}>
      <div className="grid max-w-3xl gap-8">
        <div className="grid gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Ajustes de reparto</h1>
          <p className="text-muted-foreground text-sm">
            Estas reglas deciden qué fechas de entrega pueden elegir los clientes y el importe mínimo del pedido. Los cambios se aplican al momento.
          </p>
        </div>
        <section aria-labelledby="rules" className="grid gap-3">
          <h2 id="rules" className="text-lg font-medium">
            Reglas de pedido
          </h2>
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
          <h2 id="blackouts" className="text-lg font-medium">
            Días sin reparto
          </h2>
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
