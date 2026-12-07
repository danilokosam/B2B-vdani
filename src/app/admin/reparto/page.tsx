import type { Metadata } from "next";
import { Suspense } from "react";
import { RouteSheet } from "@/modules/delivery/presentation/admin/route-sheet";
import { ORDER_STATUSES, type OrderStatus } from "@/modules/orders";
import { formatLongDate } from "@/modules/orders/presentation/labels";
import { OrderStatusBadge } from "@/modules/orders/presentation/status-badge";
import { getContainer } from "@/server/container";
import { TextField } from "@/shared/ui/components/form-field";
import { PageSkeleton } from "../../_components/page-skeleton";
import { AppShell } from "../../_components/app-shell";
import { requireAdminPage } from "../../_components/guards";
import { PageHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../_components/page-help";
import { ClearFilters } from "@/shared/ui/components/clear-filters";
import { hasActiveFilters } from "@/shared/ui/lib/filters";
import { ViewButton } from "@/shared/ui/components/view-button";

export const metadata: Metadata = { title: "Hoja de reparto" };

const first = (value: string | string[] | undefined): string => (Array.isArray(value) ? (value[0] ?? "") : (value ?? ""));
const isOrderStatus = (value: string): value is OrderStatus => (ORDER_STATUSES as readonly string[]).includes(value);

export default function RouteSheetPage({ searchParams }: PageProps<"/admin/reparto">) {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <SheetContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SheetContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const date = first(params.fecha);
  const result = await getContainer().delivery.getRouteSheet(session, { date });

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <PageHeader title="Hoja de reparto" {...helpFor("/admin/reparto")} />
        <form method="get" data-tour="filters" className="grid gap-3 sm:grid-cols-[200px_auto] sm:items-end">
          <TextField name="fecha" type="date" label="Fecha de entrega" defaultValue={result.ok ? result.value.date.toString() : date} />
          <div className="relative flex flex-wrap items-center gap-2">
            {/* Keyed by the day shown, so a new day starts from a fresh state. */}
            <ViewButton key={result.ok ? result.value.date.toString() : date} empty={result.ok && result.value.groups.length === 0} hint="Elige otra fecha para ver otro día." />
            <ClearFilters href="/admin/reparto" active={hasActiveFilters(params, ["fecha"])} />
          </div>
        </form>
        {result.ok ? (
          <>
            <p className="font-medium first-letter:uppercase">{formatLongDate(result.value.date)}</p>
            <div data-tour="route-sheet">
              <RouteSheet sheet={result.value} renderStatus={(status) => (isOrderStatus(status) ? <OrderStatusBadge status={status} /> : null)} />
            </div>
          </>
        ) : (
          <p role="alert" className="text-destructive text-sm">
            Revisa la fecha.
          </p>
        )}
      </div>
    </AppShell>
  );
}
