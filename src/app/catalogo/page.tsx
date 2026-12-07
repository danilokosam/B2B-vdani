import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogGrid } from "@/modules/catalog/presentation/customer/catalog-grid";
import { getContainer } from "@/server/container";
import { getPriceDisplay } from "../_components/price-display";
import { Button, buttonVariants } from "@/shared/ui/components/button";
import { TextField } from "@/shared/ui/components/form-field";
import { PageSkeleton } from "../_components/page-skeleton";
import { AppShell } from "../_components/app-shell";
import { requireActiveCustomerPage } from "../_components/guards";
import { renderAddToCart } from "./_components/add-to-cart";
import { ShoppingCart } from "lucide-react";
import { PageHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../_components/page-help";
import { ClearFilters } from "@/shared/ui/components/clear-filters";

export const metadata: Metadata = { title: "Catálogo" };

export default function CatalogPage({ searchParams }: PageProps<"/catalogo">) {
  return (
    <Suspense fallback={<PageSkeleton variant="cards" />}>
      <CatalogContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CatalogContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireActiveCustomerPage();
  const raw = (await searchParams).q;
  const search = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  const [result, priceDisplay] = await Promise.all([getContainer().catalog.browse(session, { search }), getPriceDisplay(session)]);

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <PageHeader
          title="Catálogo"
          {...helpFor("/catalogo")}
          actions={
            <Link href="/carrito" className={buttonVariants({ variant: "outline" })} data-tour="cart-link">
              <ShoppingCart aria-hidden />
              Ver carrito
            </Link>
          }
        />
        <p className="bg-accent/60 text-accent-foreground rounded-lg px-3 py-2 text-sm" data-tour="price-note">
          {priceDisplay === "VAT_INCLUSIVE" ? "Precios de tu tarifa, IVA incluido." : "Precios de tu tarifa, sin IVA."} El IVA se indica en cada producto.
        </p>
        <form method="get" role="search" data-tour="filters" className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <TextField name="q" type="search" label="Buscar producto" placeholder="Nombre o referencia" defaultValue={search} />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit">Buscar</Button>
            <ClearFilters href="/catalogo" active={search.trim() !== ""} />
          </div>
        </form>
        {result.ok ? (
          <div data-tour="product-list">
            <CatalogGrid products={result.value} priceDisplay={priceDisplay} renderAction={renderAddToCart} />
          </div>
        ) : (
          <p role="alert" className="text-destructive text-sm">
            Revisa la búsqueda.
          </p>
        )}
      </div>
    </AppShell>
  );
}
