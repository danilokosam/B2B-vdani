import type { Metadata } from "next";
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
            Del <span className="text-foreground">{formatLongDate(stats.from)}</span> al{" "}
            <span className="text-foreground">{formatLongDate(stats.to)}</span>. Pedidos no cancelados, por fecha de entrega; importes sin IVA.
          </p>
        </nav>

        <section aria-labelledby="totals" className="grid gap-3">
          <h2 id="totals" className="sr-only">
            Resumen del periodo
          </h2>
          <div className="bg-card grid gap-4 rounded-xl border p-4 shadow-xs sm:grid-cols-3 sm:p-5">
            <StatTile label="Importe pedido (sin IVA)" value={formatEuros(stats.totals.net)} />
            <StatTile label="Pedidos" value={String(stats.totals.orderCount)} />
            <StatTile label="Pedido medio" value={stats.totals.averageOrder ? formatEuros(stats.totals.averageOrder) : "—"} />
          </div>
        </section>

        <Section id="weekly" tour="weekly" title="Importe pedido por semana" description="Sin IVA, por la semana de la fecha de entrega (de lunes a domingo).">
          {stats.totals.orderCount === 0 ? <Empty>No hay pedidos en este periodo.</Empty> : <WeeklyChart weeks={stats.weekly} />}
        </Section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section id="formats" tour="formats" title="Productos más pedidos" description="Los 10 formatos con más importe. Cada cantidad va en su propia unidad.">
            {stats.formats.length === 0 ? (
              <Empty>No hay pedidos en este periodo.</Empty>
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
                  detail: `${quantity(format.quantityMilli)} ${UNIT_SHORT[format.unit]} · ${ordersLabel(format.orderCount)} · Ref. ${format.sku}`,
                  value: format.net,
                }))}
              />
            )}
          </Section>

          <Section id="customers" tour="customers" title="Mejores clientes" description="Los 10 clientes con más importe pedido en el periodo.">
            {stats.customers.length === 0 ? (
              <Empty>No hay pedidos en este periodo.</Empty>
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
                  detail: `${ordersLabel(customer.orderCount)} · última entrega ${formatShortDate(customer.lastDeliveryDate)}`,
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
          description={`Clientes activos cuyo último pedido fue para hace ${INACTIVE_AFTER_DAYS} días o más. Los que nunca han pedido no aparecen.`}
        >
          {stats.inactiveCustomers.length === 0 ? (
            <Empty>Todos tus clientes activos han pedido en los últimos {INACTIVE_AFTER_DAYS} días.</Empty>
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
                      Último pedido para el {formatShortDate(customer.lastDeliveryDate)} · {daysAgo(customer.daysSince)}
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
