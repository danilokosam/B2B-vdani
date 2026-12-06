import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogGrid } from "@/modules/catalog/presentation/customer/catalog-grid";
import { getContainer } from "@/server/container";
import { getPriceDisplay } from "../_components/price-display";
import { Button } from "@/shared/ui/components/button";
import { TextField } from "@/shared/ui/components/form-field";
import { PageSkeleton } from "@/shared/ui/components/page-skeleton";
import { AppShell } from "../_components/app-shell";
import { requireActiveCustomerPage } from "../_components/guards";
import { renderAddToCart } from "./_components/add-to-cart";

export const metadata: Metadata = { title: "Catálogo" };

export default function CatalogPage({ searchParams }: PageProps<"/catalogo">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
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
        <div className="grid gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Catálogo</h1>
          <p className="text-muted-foreground text-sm">
            {priceDisplay === "VAT_INCLUSIVE" ? "Precios de tu tarifa, IVA incluido." : "Precios de tu tarifa, sin IVA."} El IVA se indica en cada producto.
          </p>
          <Link href="/carrito" className="text-sm underline underline-offset-4">
            Ver carrito
          </Link>
        </div>
        <form method="get" role="search" className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <TextField name="q" type="search" label="Buscar producto" placeholder="Nombre o referencia" defaultValue={search} />
          <Button type="submit">Buscar</Button>
        </form>
        {result.ok ? (
          <CatalogGrid products={result.value} priceDisplay={priceDisplay} renderAction={renderAddToCart} />
        ) : (
          <p role="alert" className="text-destructive text-sm">
            Revisa la búsqueda.
          </p>
        )}
      </div>
    </AppShell>
  );
}
