import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ORDER_PAGE_SIZE } from "@/modules/orders";
import { OrderList } from "@/modules/orders/presentation/order-list";
import { getContainer } from "@/server/container";
import { PageSkeleton } from "../_components/page-skeleton";
import { AppShell } from "../_components/app-shell";
import { requireActiveCustomerPage } from "../_components/guards";
import { PageHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../_components/page-help";

export const metadata: Metadata = { title: "Mis pedidos" };

export default function MyOrdersPage({ searchParams }: PageProps<"/pedidos">) {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <MyOrders searchParams={searchParams} />
    </Suspense>
  );
}

async function MyOrders({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireActiveCustomerPage();
  const raw = (await searchParams).page;
  const page = Math.max(1, Number.parseInt((Array.isArray(raw) ? raw[0] : raw) ?? "1", 10) || 1);
  const result = await getContainer().orders.listMyOrders(session, { page });
  const content = result.ok ? result.value : { items: [], total: 0 };
  const totalPages = Math.max(1, Math.ceil(content.total / ORDER_PAGE_SIZE));

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <PageHeader title="Mis pedidos" {...helpFor("/pedidos")} />
        <div data-tour="order-list">
          <OrderList orders={content.items} href={(id) => `/pedidos/${id}`} />
        </div>
        {totalPages > 1 ? (
          <nav aria-label="Paginación" className="flex items-center justify-between text-sm">
            {page > 1 ? <Link href={`/pedidos?page=${page - 1}`}>← Más recientes</Link> : <span />}
            <span>
              Página {page} de {totalPages}
            </span>
            {page < totalPages ? <Link href={`/pedidos?page=${page + 1}`}>Anteriores →</Link> : <span />}
          </nav>
        ) : null}
      </div>
    </AppShell>
  );
}
