import type { Metadata } from "next";
import { Info } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { UNIT_SHORT } from "@/modules/catalog/presentation/labels";
import { INACTIVE_AFTER_DAYS, STATISTICS_PERIODS } from "@/modules/orders";
import { RankingBars, StatTile, WeeklyChart, ordersLabel } from "@/modules/orders/presentation/admin/statistics/charts";
import { formatLongDate, formatShortDate } from "@/modules/orders/presentation/labels";
import { getContainer } from "@/server/container";
import { Quantity } from "@/shared/kernel/quantity";
import { cn } from "@/shared/ui/lib/utils";
import { formatEuros, formatQuantity } from "@/shared/ui/lib/money-format";
import { PageHeader } from "@/shared/ui/components/page-header";
import { PageSkeleton } from "../../_components/page-skeleton";
import { AppShell } from "../../_components/app-shell";
import { requireAdminPage } from "../../_components/guards";
import { helpFor } from "../../_components/page-help";

export const metadata: Metadata = { title: "Estadísticas" };

const first = (value: string | string[] | undefined): string => (Array.isArray(value) ? (value[0] ?? "") : (value ?? ""));
const quantity = (milli: number) => formatQuantity(Quantity.fromMilli(milli).toDecimalString());
const daysAgo = (days: number) => (days === 1 ? "hace 1 día" : `hace ${days} días`);

export default function StatisticsPage({ searchParams }: PageProps<"/admin/estadisticas">) {
  return (
    <Suspense fallback={<PageSkeleton variant="cards" />}>
      <StatisticsContent searchParams={searchParams} />
    </Suspense>
  );
}

/** A card section; `tour` is its guided-tour marker (ADR-0030). */
function Section({ id, tour, title, description, children }: { readonly id: string; readonly tour: string; readonly title: string; readonly description: string; readonly children: ReactNode }) {
  return (
    <section aria-labelledby={id} data-tour={tour} className="bg-card grid content-start gap-4 rounded-xl border p-4 shadow-xs sm:p-5">
      <div className="grid gap-0.5">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        <p className="text-muted-foreground text-sm">{description}</p>
      </div>
      {children}
    </section>
  );
}

const Empty = ({ children }: { readonly children: ReactNode }) => (
  <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">{children}</p>
);

async function StatisticsContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const result = await getContainer().orders.getStatistics(session, { weeks: first(params.semanas) });
  if (!result.ok) throw new Error(result.error.code);
  const stats = result.value;

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <PageHeader title="Estadísticas" {...helpFor("/admin/estadisticas")} />

        <nav aria-label="Periodo" data-tour="period" className="grid gap-2">
          <p className="text-sm font-medium">¿Cuántas semanas quieres mirar hacia atrás?</p>
          <ul className="bg-muted flex w-fit flex-wrap gap-1 rounded-lg p-1">
            {STATISTICS_PERIODS.map((weeks) => (
              <li key={weeks}>
                <Link
                  href={`/admin/estadisticas?semanas=${weeks}`}
                  aria-current={weeks === stats.weeks ? "page" : undefined}
                  className={cn(
                    "focus-visible:ring-ring/50 block rounded-md px-3 py-1.5 text-sm font-medium outline-none focus-visible:ring-3",
                    weeks === stats.weeks ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {weeks} semanas
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground text-sm">
            Estás viendo las últimas <span className="text-foreground font-medium">{stats.weeks} semanas</span>: del{" "}
            <span className="text-foreground">{formatLongDate(stats.from)}</span> al <span className="text-foreground">{formatLongDate(stats.to)}</span>. La
            semana actual está incluida aunque aún no ha terminado.
          </p>
        </nav>

        <aside aria-labelledby="how" data-tour="how" className="bg-info/10 border-info/30 grid gap-2 rounded-xl border p-4 text-sm">
          <h2 id="how" className="flex items-center gap-2 font-semibold">
            <Info aria-hidden className="text-info size-4" />
            Cómo se calculan estas cifras
          </h2>
          <ul className="grid list-disc gap-1 pl-5">
            <li>
              <strong>Importes sin IVA</strong>, con los precios que tenía cada pedido cuando se hizo. Si cambias una tarifa, las cifras pasadas no cambian.
            </li>
            <li>
              <strong>Cuentan todos los pedidos menos los cancelados</strong>, también los que aún están pendientes de confirmar.
            </li>
            <li>
              <strong>Cada pedido cuenta en la semana de su fecha de entrega</strong>, no en la del día en que el cliente lo hizo.
            </li>
            <li>
              <strong>Es lo pedido, no lo entregado ni lo facturado.</strong> Si al entregar cambia la cantidad, eso queda en el albarán, no aquí.
            </li>
          </ul>
        </aside>

        <section aria-labelledby="totals" className="grid gap-3">
          <h2 id="totals" className="text-lg font-semibold">
            Resumen de las {stats.weeks} semanas
          </h2>
          <div className="bg-card grid gap-5 rounded-xl border p-4 shadow-xs sm:grid-cols-3 sm:p-5">
            <StatTile label="Importe pedido (sin IVA)" value={formatEuros(stats.totals.net)} detail="La suma de todos los pedidos con entrega en estas semanas." />
            <StatTile label="Pedidos" value={String(stats.totals.orderCount)} detail="Cuántos pedidos tienen su entrega en estas semanas." />
            <StatTile
              label="Pedido medio"
              value={stats.totals.averageOrder ? formatEuros(stats.totals.averageOrder) : "—"}
              detail="Importe pedido dividido entre el número de pedidos: lo que suele sumar cada pedido."
            />
          </div>
        </section>

        <Section
          id="weekly"
          tour="weekly"
          title="Importe pedido por semana"
          description="Cada barra es una semana, de lunes a domingo. Cuanto más alta, más importe (sin IVA) se pidió para entregar esa semana. Pasa el ratón por una barra para ver su cifra exacta."
        >
          {stats.totals.orderCount === 0 ? <Empty>No hay pedidos con entrega en estas semanas.</Empty> : <WeeklyChart weeks={stats.weekly} currentWeek={stats.currentWeek} />}
        </Section>

        <Section
          id="upcoming"
          tour="upcoming"
          title="Ya pedido para las próximas semanas"
          description={`Pedidos que tus clientes ya han hecho con entrega a partir del ${formatLongDate(stats.upcoming.from)}. No están sumados en las cifras de arriba: pasarán al gráfico cuando llegue su semana. Incluye los pendientes de confirmar.`}
        >
          {stats.upcoming.orderCount === 0 ? (
            <Empty>Todavía no hay pedidos con entrega en las próximas semanas.</Empty>
          ) : (
            <div className="grid gap-4 sm:grid-cols-[minmax(0,14rem)_1fr]">
              <StatTile label="Total ya pedido (sin IVA)" value={formatEuros(stats.upcoming.net)} detail={`En ${ordersLabel(stats.upcoming.orderCount)}.`} />
              <ul className="divide-y rounded-lg border text-sm" aria-label="Ya pedido por semana">
                {stats.upcoming.weeks.map((week) => (
                  <li key={week.weekStart.toString()} className="flex flex-wrap items-baseline justify-between gap-2 p-3">
                    <span>
                      Semana del {formatShortDate(week.weekStart)} al {formatShortDate(week.weekStart.addDays(6))}
                    </span>
                    <span>
                      <span className="font-medium tabular-nums">{formatEuros(week.net)}</span>
                      <span className="text-muted-foreground"> · {ordersLabel(week.orderCount)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section
            id="formats"
            tour="formats"
            title="Productos más pedidos"
            description="Los 10 formatos de venta que más importe han sumado en estas semanas, de mayor a menor. La barra compara cada uno con el primero de la lista. Debajo: la cantidad total pedida, en la unidad de ese formato (kilos, paquetes, cajas…), y en cuántos pedidos aparece."
          >
            {stats.formats.length === 0 ? (
              <Empty>No hay pedidos con entrega en estas semanas.</Empty>
            ) : (
              <RankingBars
                label="Productos más pedidos"
                items={stats.formats.map((format) => ({
                  key: format.formatId,
                  label: (
                    <>
                      {format.productName} · {format.formatName}
                    </>
                  ),
                  detail: `Total pedido: ${quantity(format.quantityMilli)} ${UNIT_SHORT[format.unit]} · aparece en ${ordersLabel(format.orderCount)} · Ref. ${format.sku}`,
                  value: format.net,
                }))}
              />
            )}
          </Section>

          <Section
            id="customers"
            tour="customers"
            title="Mejores clientes"
            description="Los 10 clientes que más importe han pedido en estas semanas, de mayor a menor. La barra compara cada uno con el primero. Pulsa un nombre para abrir su ficha."
          >
            {stats.customers.length === 0 ? (
              <Empty>No hay pedidos con entrega en estas semanas.</Empty>
            ) : (
              <RankingBars
                label="Mejores clientes"
                items={stats.customers.map((customer) => ({
                  key: customer.customerId,
                  label: (
                    <Link href={`/admin/clientes/${customer.customerId}`} className="hover:text-primary underline-offset-4 hover:underline">
                      {customer.businessName}
                    </Link>
                  ),
                  detail: `${ordersLabel(customer.orderCount)} en estas semanas · su última entrega: ${formatShortDate(customer.lastDeliveryDate)}`,
                  value: customer.net,
                }))}
              />
            )}
          </Section>
        </div>

        <Section
          id="inactive"
          tour="inactive"
          title="Clientes a los que llamar"
          description={`Clientes activos cuyo pedido más reciente tenía la entrega hace ${INACTIVE_AFTER_DAYS} días o más. Puede ser un buen momento para llamarles. No aparecen los que nunca han pedido. Esta lista no depende del periodo elegido.`}
        >
          {stats.inactiveCustomers.length === 0 ? (
            <Empty>Todos tus clientes activos tienen algún pedido con entrega en los últimos {INACTIVE_AFTER_DAYS} días.</Empty>
          ) : (
            <ul className="divide-y rounded-lg border" aria-label="Clientes a los que llamar">
              {stats.inactiveCustomers.map((customer) => (
                <li key={customer.customerId}>
                  <Link
                    href={`/admin/clientes/${customer.customerId}`}
                    className="hover:bg-muted/50 focus-visible:ring-ring/50 flex flex-wrap items-baseline justify-between gap-2 p-3 text-sm outline-none focus-visible:ring-3"
                  >
                    <span className="font-medium">{customer.businessName}</span>
                    <span className="text-muted-foreground">
                      Su último pedido era para el {formatShortDate(customer.lastDeliveryDate)} · {daysAgo(customer.daysSince)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </AppShell>
  );
}
