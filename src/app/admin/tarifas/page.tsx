import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PriceListForm } from "@/modules/pricing/presentation/admin/price-list-form";
import { getContainer } from "@/server/container";
import { Badge } from "@/shared/ui/components/badge";
import { PageSkeleton } from "../../_components/page-skeleton";
import { AppShell } from "../../_components/app-shell";
import { requireAdminPage } from "../../_components/guards";
import { createPriceListAction } from "./actions";
import { PageHeader, SectionHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../_components/page-help";

export const metadata: Metadata = { title: "Tarifas" };

export default function PriceListsPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <PriceListsContent />
    </Suspense>
  );
}

async function PriceListsContent() {
  const session = await requireAdminPage();
  const result = await getContainer().pricing.listForAdmin(session);
  const lists = result.ok ? result.value : [];

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <PageHeader title="Tarifas" {...helpFor("/admin/tarifas")} />
        <ul className="grid gap-3 md:grid-cols-2" data-tour="price-lists">
          {lists.map((list) => (
            <li key={list.id} className="link-card bg-card grid gap-1 rounded-lg border p-4">
              <div className="flex items-center justify-between gap-2">
                <Link href={`/admin/tarifas/${list.id}`} className="link-card-target font-medium">
                  {list.name}
                </Link>
                {list.archivedAt ? <Badge variant="outline">Archivada</Badge> : null}
              </div>
              {list.description ? <p className="text-muted-foreground text-sm">{list.description}</p> : null}
              <p className="text-muted-foreground text-xs">
                {list.assignedCustomers === 1 ? "1 cliente" : `${list.assignedCustomers} clientes`}
              </p>
            </li>
          ))}
        </ul>
        <section aria-labelledby="new-list" className="grid max-w-xl gap-3 rounded-lg border border-dashed p-4">
          <SectionHeader id="new-list" title="Nueva tarifa" description="Crea una lista de precios para un grupo de clientes." />
          <PriceListForm action={createPriceListAction} submitLabel="Crear tarifa" />
        </section>
      </div>
    </AppShell>
  );
}
