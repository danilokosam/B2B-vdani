import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { UNIT_LABELS } from "@/modules/catalog/presentation/labels";
import { PriceGrid } from "@/modules/pricing/presentation/admin/price-grid";
import { PriceListForm } from "@/modules/pricing/presentation/admin/price-list-form";
import { getContainer } from "@/server/container";
import { ActionButton } from "@/shared/ui/components/action-button";
import { Badge } from "@/shared/ui/components/badge";
import { PageSkeleton } from "@/shared/ui/components/page-skeleton";
import { Separator } from "@/shared/ui/components/separator";
import { toPriceInput } from "@/shared/ui/lib/money-format";
import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import { AppShell } from "../../../_components/app-shell";
import { requireAdminPage } from "../../../_components/guards";
import { archivePriceListAction, restorePriceListAction, savePricesAction, updatePriceListAction } from "./actions";

export const metadata: Metadata = { title: "Tarifa" };

export default function PriceListPage({ params }: PageProps<"/admin/tarifas/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PriceListDetail params={params} />
    </Suspense>
  );
}

const unitLabel = (unit: string) => UNIT_LABELS[unit as MeasurementUnit] ?? unit;

async function PriceListDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminPage();
  const { id } = await params;
  const container = getContainer();
  const [listResult, pricesResult] = await Promise.all([container.pricing.getPriceList(session, id), container.pricing.getPrices(session, id)]);
  if (!listResult.ok || !pricesResult.ok) notFound();
  const list = listResult.value;
  const archived = list.archivedAt !== null;
  // Money values become plain strings before reaching the client component.
  const rows = pricesResult.value.rows.map((row) => ({
    formatId: row.formatId,
    productName: row.productName,
    sku: row.sku,
    formatName: row.formatName,
    unitLabel: unitLabel(row.unit),
    isAvailable: row.isAvailable,
    price: toPriceInput(row.netPrice),
  }));

  return (
    <AppShell session={session}>
      <div className="grid gap-8">
        <Link href="/admin/tarifas" className="text-muted-foreground text-sm underline-offset-4 hover:underline">
          ← Volver a tarifas
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{list.name}</h1>
            {archived ? <Badge variant="outline">Archivada</Badge> : null}
            <span className="text-muted-foreground text-sm">
              {list.assignedCustomers === 1 ? "1 cliente" : `${list.assignedCustomers} clientes`}
            </span>
          </div>
          {archived ? (
            <ActionButton action={restorePriceListAction.bind(null, list.id)} variant="outline">
              Restaurar tarifa
            </ActionButton>
          ) : (
            <ActionButton action={archivePriceListAction.bind(null, list.id)} variant="outline" confirmMessage="¿Archivar esta tarifa?">
              Archivar tarifa
            </ActionButton>
          )}
        </div>

        <section aria-labelledby="list-data" className="grid max-w-xl gap-3">
          <h2 id="list-data" className="text-lg font-medium">
            Datos de la tarifa
          </h2>
          <PriceListForm action={updatePriceListAction.bind(null, list.id)} list={list} submitLabel="Guardar tarifa" />
        </section>

        <Separator />

        <section aria-labelledby="prices" className="grid gap-3">
          <h2 id="prices" className="text-lg font-medium">
            Precios
          </h2>
          {archived ? <p className="text-muted-foreground text-sm">Restaura la tarifa para editar sus precios.</p> : null}
          <PriceGrid action={savePricesAction.bind(null, list.id)} rows={rows} disabled={archived} />
        </section>
      </div>
    </AppShell>
  );
}
