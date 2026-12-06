import type { Metadata } from "next";
import { Suspense } from "react";
import { RouteSheet } from "@/modules/delivery/presentation/admin/route-sheet";
import { ORDER_STATUSES, type OrderStatus } from "@/modules/orders";
import { formatLongDate } from "@/modules/orders/presentation/labels";
import { OrderStatusBadge } from "@/modules/orders/presentation/status-badge";
import { getContainer } from "@/server/container";
import { Button } from "@/shared/ui/components/button";
import { TextField } from "@/shared/ui/components/form-field";
import { PageSkeleton } from "@/shared/ui/components/page-skeleton";
import { AppShell } from "../../_components/app-shell";
import { requireAdminPage } from "../../_components/guards";

export const metadata: Metadata = { title: "Hoja de reparto" };

const first = (value: string | string[] | undefined): string => (Array.isArray(value) ? (value[0] ?? "") : (value ?? ""));
const isOrderStatus = (value: string): value is OrderStatus => (ORDER_STATUSES as readonly string[]).includes(value);

export default function RouteSheetPage({ searchParams }: PageProps<"/admin/reparto">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SheetContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SheetContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireAdminPage();
  const date = first((await searchParams).fecha);
  const result = await getContainer().delivery.getRouteSheet(session, { date });

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <div className="grid gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Hoja de reparto</h1>
          <p className="text-muted-foreground text-sm">Pedidos del día (sin cancelados) agrupados por la ruta actual de cada cliente.</p>
        </div>
        <form method="get" className="grid gap-3 sm:grid-cols-[200px_auto] sm:items-end">
          <TextField name="fecha" type="date" label="Fecha de entrega" defaultValue={result.ok ? result.value.date.toString() : date} />
          <Button type="submit" className="justify-self-start">
            Ver
          </Button>
        </form>
        {result.ok ? (
          <>
            <p className="font-medium first-letter:uppercase">{formatLongDate(result.value.date)}</p>
            <RouteSheet sheet={result.value} renderStatus={(status) => (isOrderStatus(status) ? <OrderStatusBadge status={status} /> : null)} />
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
