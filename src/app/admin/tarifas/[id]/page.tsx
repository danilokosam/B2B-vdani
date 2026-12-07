import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { UNIT_LABELS } from "@/modules/catalog/presentation/labels";
import { PriceGrid } from "@/modules/pricing/presentation/admin/price-grid";
import { PriceListForm } from "@/modules/pricing/presentation/admin/price-list-form";
import { getContainer } from "@/server/container";
import { ActionButton } from "@/shared/ui/components/action-button";
import { Badge } from "@/shared/ui/components/badge";
import { PageSkeleton } from "../../../_components/page-skeleton";
import { Separator } from "@/shared/ui/components/separator";
import { toPriceInput } from "@/shared/ui/lib/money-format";
import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import { AppShell } from "../../../_components/app-shell";
import { requireAdminPage } from "../../../_components/guards";
import { archivePriceListAction, restorePriceListAction, savePricesAction, updatePriceListAction } from "./actions";
import { BackLink } from "@/shared/ui/components/back-link";
import { PageHeader, SectionHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../../_components/page-help";

export const metadata: Metadata = { title: "Tarifa" };

export default function PriceListPage({ params }: PageProps<"/admin/tarifas/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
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
        <BackLink href="/admin/tarifas">Volver a tarifas</BackLink>
        <PageHeader
          title={list.name}
          {...helpFor("/admin/tarifas/[id]")}
          meta={
            <>
              {archived ? <Badge variant="outline">Archivada</Badge> : null}
              <span className="text-muted-foreground text-sm">
                {list.assignedCustomers === 1 ? "1 cliente" : `${list.assignedCustomers} clientes`}
              </span>
            </>
          }
          actions={
          archived ? (
            <ActionButton action={restorePriceListAction.bind(null, list.id)} variant="outline">
              Restaurar tarifa
            </ActionButton>
          ) : (
            <ActionButton action={archivePriceListAction.bind(null, list.id)} variant="outline" confirmMessage="¿Archivar esta tarifa?">
              Archivar tarifa
            </ActionButton>
          )
          }
        />

        <section aria-labelledby="list-data" className="grid max-w-xl gap-3">
          <SectionHeader id="list-data" title="Datos de la tarifa" description="Nombre y descripción de la tarifa." />
          <PriceListForm action={updatePriceListAction.bind(null, list.id)} list={list} submitLabel="Guardar tarifa" />
        </section>

        <Separator />

        <section aria-labelledby="prices" className="grid gap-3">
          <SectionHeader id="prices" title="Precios" description="Precio sin IVA de cada formato. Deja vacío el que no quieras ofrecer a estos clientes." help={<p>Los cambios solo afectan a los pedidos nuevos: los pedidos hechos conservan su precio.</p>} />
          {archived ? <p className="text-muted-foreground text-sm">Restaura la tarifa para editar sus precios.</p> : null}
          <PriceGrid action={savePricesAction.bind(null, list.id)} rows={rows} disabled={archived} />
        </section>
      </div>
    </AppShell>
  );
}
