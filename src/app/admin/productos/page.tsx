import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PRODUCT_PAGE_SIZE } from "@/modules/catalog";
import { ProductList } from "@/modules/catalog/presentation/admin/product-list";
import { getContainer } from "@/server/container";
import { Button, buttonVariants } from "@/shared/ui/components/button";
import { SelectField, TextField } from "@/shared/ui/components/form-field";
import { PageSkeleton } from "../../_components/page-skeleton";
import { AppShell } from "../../_components/app-shell";
import { requireAdminPage } from "../../_components/guards";
import { Plus } from "lucide-react";
import { PageHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../_components/page-help";
import { ClearFilters } from "@/shared/ui/components/clear-filters";
import { hasActiveFilters } from "@/shared/ui/lib/filters";

export const metadata: Metadata = { title: "Productos" };

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function ProductsPage({ searchParams }: PageProps<"/admin/productos">) {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <ProductsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ProductsContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const search = first(params.q) ?? "";
  const archive = first(params.estado) === "archivados" ? "archived" : "active";
  const page = first(params.page) ?? "1";
  const result = await getContainer().catalog.listProducts(session, { search, archive, page });
  const content = result.ok ? result.value : { items: [], total: 0 };
  const currentPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const totalPages = Math.max(1, Math.ceil(content.total / PRODUCT_PAGE_SIZE));
  const pageHref = (target: number) => {
    const query = new URLSearchParams({ ...(search ? { q: search } : {}), ...(archive === "archived" ? { estado: "archivados" } : {}), page: String(target) });
    return `/admin/productos?${query.toString()}`;
  };

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <PageHeader
          title="Productos"
          {...helpFor("/admin/productos")}
          actions={
            <Link href="/admin/productos/nuevo" className={buttonVariants()} data-tour="new-product">
              <Plus aria-hidden />
              Nuevo producto
            </Link>
          }
        />
        <form method="get" className="grid gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end">
          <TextField name="q" type="search" label="Buscar" placeholder="Nombre o SKU" defaultValue={search} data-tour="search" />
          <SelectField
            name="estado"
            label="Mostrar"
            data-tour="show"
            options={[
              { value: "", label: "Activos" },
              { value: "archivados", label: "Archivados" },
            ]}
            defaultValue={archive === "archived" ? "archivados" : ""}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit">Filtrar</Button>
            <ClearFilters href="/admin/productos" active={hasActiveFilters(params, ["q", "estado"])} />
          </div>
        </form>
        <p className="text-muted-foreground text-sm">{content.total} productos</p>
        <ProductList products={content.items} />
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
