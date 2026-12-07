import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CUSTOMER_PAGE_SIZE, CUSTOMER_STATUSES } from "@/modules/customers";
import { CustomerList } from "@/modules/customers/presentation/admin/customer-list";
import { CustomerStatusLegend } from "@/modules/customers/presentation/admin/customer-status-legend";
import { CUSTOMER_STATUS_LABELS } from "@/modules/customers/presentation/labels";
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

export const metadata: Metadata = { title: "Clientes" };

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

export default function CustomersPage({ searchParams }: PageProps<"/admin/clientes">) {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <CustomersContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CustomersContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const status = first(params.status) ?? "";
  const search = first(params.q) ?? "";
  const page = first(params.page) ?? "1";

  const result = await getContainer().customers.list(session, { status, search, page });
  const content = result.ok ? result.value : { items: [], total: 0 };
  const currentPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const totalPages = Math.max(1, Math.ceil(content.total / CUSTOMER_PAGE_SIZE));
  const pageHref = (target: number) => {
    const query = new URLSearchParams({ ...(status ? { status } : {}), ...(search ? { q: search } : {}), page: String(target) });
    return `/admin/clientes?${query.toString()}`;
  };

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <PageHeader title="Clientes" {...helpFor("/admin/clientes")} />
        <form method="get" data-tour="filters" className="grid gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end">
          <TextField name="q" type="search" label="Buscar" placeholder="Negocio, CIF, contacto o correo" defaultValue={search} />
          <SelectField
            name="status"
            label="Estado"
            placeholder="Todos"
            options={CUSTOMER_STATUSES.map((value) => ({ value, label: CUSTOMER_STATUS_LABELS[value] }))}
            defaultValue={status}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit">Filtrar</Button>
            <ClearFilters href="/admin/clientes" active={hasActiveFilters(params, ["q", "status"])} />
          </div>
        </form>
        {!result.ok ? (
          <p role="alert" className="text-destructive text-sm">
            Revisa los filtros de búsqueda.
          </p>
        ) : null}
        <CustomerStatusLegend />
        <p className="text-muted-foreground text-sm">{content.total} clientes</p>
        <div data-tour="customer-list">
          <CustomerList customers={content.items} />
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
