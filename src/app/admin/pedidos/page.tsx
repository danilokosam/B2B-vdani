import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ADMIN_ORDER_PAGE_SIZE, ORDER_STATUSES } from "@/modules/orders";
import { AdminOrderList } from "@/modules/orders/presentation/admin/admin-order-list";
import { ORDER_STATUS_LABELS } from "@/modules/orders/presentation/labels";
import { getContainer } from "@/server/container";
import { Button } from "@/shared/ui/components/button";
import { SelectField, TextField } from "@/shared/ui/components/form-field";
import { PageSkeleton } from "../../_components/page-skeleton";
import { AppShell } from "../../_components/app-shell";
import { requireAdminPage } from "../../_components/guards";
import { PageHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../_components/page-help";
import { ClearFilters } from "@/shared/ui/components/clear-filters";
import { hasActiveFilters } from "@/shared/ui/lib/filters";

export const metadata: Metadata = { title: "Pedidos" };

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined): string => (Array.isArray(value) ? (value[0] ?? "") : (value ?? ""));

export default function AdminOrdersPage({ searchParams }: PageProps<"/admin/pedidos">) {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <OrdersContent searchParams={searchParams} />
    </Suspense>
  );
}

async function OrdersContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const filters = { status: first(params.status), date: first(params.fecha), search: first(params.q), route: first(params.ruta) };
  const page = first(params.page) || "1";
  const container = getContainer();
  const [result, routesResult] = await Promise.all([container.orders.list(session, { ...filters, page }), container.delivery.listRoutes(session)]);
  const content = result.ok ? result.value : { items: [], total: 0 };
  const routes = routesResult.ok ? routesResult.value : [];
  const currentPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const totalPages = Math.max(1, Math.ceil(content.total / ADMIN_ORDER_PAGE_SIZE));
  const pageHref = (target: number) => {
    const query = new URLSearchParams();
    if (filters.search) query.set("q", filters.search);
    if (filters.status) query.set("status", filters.status);
    if (filters.date) query.set("fecha", filters.date);
    if (filters.route) query.set("ruta", filters.route);
    query.set("page", String(target));
    return `/admin/pedidos?${query.toString()}`;
  };

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <PageHeader title="Pedidos" {...helpFor("/admin/pedidos")} />
        <form method="get" data-tour="filters" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_180px_170px_180px_auto] lg:items-end">
          <TextField name="q" type="search" label="Buscar" placeholder="Cliente o número de pedido" defaultValue={filters.search} />
          <SelectField
            name="status"
            label="Estado"
            placeholder="Todos"
            options={ORDER_STATUSES.map((value) => ({ value, label: ORDER_STATUS_LABELS[value] }))}
            defaultValue={filters.status}
          />
          <TextField name="fecha" type="date" label="Fecha de entrega" defaultValue={filters.date} />
          <SelectField name="ruta" label="Ruta" placeholder="Todas" options={routes.map((route) => ({ value: route.id, label: route.name }))} defaultValue={filters.route} />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit">Filtrar</Button>
            <ClearFilters href="/admin/pedidos" active={hasActiveFilters(params, ["q", "status", "fecha", "ruta"])} />
          </div>
        </form>
        {!result.ok ? (
          <p role="alert" className="text-destructive text-sm">
            Revisa los filtros de búsqueda.
          </p>
        ) : null}
        <p className="text-muted-foreground text-sm">{content.total === 1 ? "1 pedido" : `${content.total} pedidos`}</p>
        <div data-tour="order-list">
          <AdminOrderList orders={content.items} />
        </div>
        {totalPages > 1 ? (
          <nav aria-label="Paginación" className="flex items-center justify-between text-sm">
            {currentPage > 1 ? <Link href={pageHref(currentPage - 1)}>← Anterior</Link> : <span />}
            <span>
              Página {currentPage} de {totalPages}
            </span>
            {currentPage < totalPages ? <Link href={pageHref(currentPage + 1)}>Siguiente →</Link> : <span />}
          </nav>
        ) : null}
      </div>
    </AppShell>
  );
}
