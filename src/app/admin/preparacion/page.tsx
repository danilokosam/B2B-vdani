import type { Metadata } from "next";
import { Suspense } from "react";
import { UNIT_SHORT } from "@/modules/catalog/presentation/labels";
import { ConsolidationTable } from "@/modules/orders/presentation/admin/consolidation-table";
import { formatLongDate, ORDER_STATUS_LABELS } from "@/modules/orders/presentation/labels";
import { getContainer } from "@/server/container";
import { Button, buttonVariants } from "@/shared/ui/components/button";
import { CheckboxField } from "@/shared/ui/components/checkbox-field";
import { TextField } from "@/shared/ui/components/form-field";
import { PageSkeleton } from "../../_components/page-skeleton";
import { AppShell } from "../../_components/app-shell";
import { requireAdminPage } from "../../_components/guards";
import { Download } from "lucide-react";
import { PageHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../_components/page-help";
import { ClearFilters } from "@/shared/ui/components/clear-filters";
import { hasActiveFilters } from "@/shared/ui/lib/filters";
import { ViewButton } from "@/shared/ui/components/view-button";

export const metadata: Metadata = { title: "Preparación" };

const first = (value: string | string[] | undefined): string => (Array.isArray(value) ? (value[0] ?? "") : (value ?? ""));

export default function PreparationPage({ searchParams }: PageProps<"/admin/preparacion">) {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <PreparationContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PreparationContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const date = first(params.fecha);
  const includePending = first(params.pendientes) === "on";
  const result = await getContainer().orders.getConsolidation(session, { date, includePending: includePending ? "on" : undefined });

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <PageHeader title="Preparación" {...helpFor("/admin/preparacion")} />
        <form method="get" data-tour="filters" className="grid gap-3 sm:grid-cols-[200px_1fr_auto] sm:items-end">
          <TextField name="fecha" type="date" label="Fecha de entrega" defaultValue={result.ok ? result.value.date.toString() : date} />
          <CheckboxField name="pendientes" label="Incluir pedidos pendientes de confirmar" defaultChecked={includePending} />
          <div className="relative flex flex-wrap items-center gap-2">
            {/* Keyed by what is shown, so a new day starts from a fresh state. */}
            <ViewButton
              key={`${result.ok ? result.value.date.toString() : date}-${includePending}`}
              empty={result.ok && result.value.lines.length === 0}
              hint="Elige otra fecha para ver otro día."
            />
            <ClearFilters href="/admin/preparacion" active={hasActiveFilters(params, ["fecha", "pendientes"])} />
          </div>
        </form>
        {result.ok ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm">
                <span className="font-medium first-letter:uppercase">{formatLongDate(result.value.date)}</span>
                <span className="text-muted-foreground"> · Estados: {result.value.statuses.map((status) => ORDER_STATUS_LABELS[status]).join(", ")}</span>
              </p>
              {result.value.lines.length > 0 ? (
                <a
                  href={`/admin/preparacion/csv?${new URLSearchParams({ fecha: result.value.date.toString(), ...(includePending ? { pendientes: "on" } : {}) }).toString()}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                  data-tour="csv"
                >
                  <Download aria-hidden />
                  Descargar CSV
                </a>
              ) : (
                // An empty sheet is not worth a file: the button stays visible, disabled, and says why.
                <span className="grid justify-items-end gap-1" data-tour="csv">
                  <Button type="button" variant="outline" size="sm" disabled aria-describedby="csv-empty">
                    <Download aria-hidden />
                    Descargar CSV
                  </Button>
                  <span id="csv-empty" className="text-muted-foreground text-xs">
                    No hay nada que descargar para este día.
                  </span>
                </span>
              )}
            </div>
            <div data-tour="consolidation">
              <ConsolidationTable lines={result.value.lines} unitShort={UNIT_SHORT} />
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
