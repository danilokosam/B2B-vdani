import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogFormatList } from "@/modules/catalog/presentation/customer/catalog-format-list";
import { ProductThumbnail } from "@/modules/catalog/presentation/customer/catalog-grid";
import { getContainer } from "@/server/container";
import { getPriceDisplay } from "../../_components/price-display";
import { Badge } from "@/shared/ui/components/badge";
import { PageSkeleton } from "../../_components/page-skeleton";
import { AppShell } from "../../_components/app-shell";
import { requireActiveCustomerPage } from "../../_components/guards";
import { renderAddToCart } from "../_components/add-to-cart";
import { BackLink } from "@/shared/ui/components/back-link";
import { PageHeader, SectionHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../_components/page-help";

export const metadata: Metadata = { title: "Producto" };

export default function CatalogProductPage({ params }: PageProps<"/catalogo/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <CatalogProduct params={params} />
    </Suspense>
  );
}

async function CatalogProduct({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireActiveCustomerPage();
  const { id } = await params;
  const [result, priceDisplay] = await Promise.all([getContainer().catalog.getCatalogProduct(session, id), getPriceDisplay(session)]);
  if (!result.ok) notFound();
  const product = result.value;

  return (
    <AppShell session={session}>
      <article className="grid gap-6">
        <BackLink href="/catalogo">Volver al catálogo</BackLink>
        <PageHeader
          title={product.name}
          {...helpFor("/catalogo/[id]")}
          meta={
            <>
              <span className="text-muted-foreground text-sm">Ref. {product.sku}</span>
              {!product.isAvailable ? <Badge variant="warning">No disponible temporalmente</Badge> : null}
            </>
          }
        />
        {product.imageIds.length > 0 ? (
          <ul className="flex gap-3 overflow-x-auto" aria-label="Fotos del producto" data-tour="photos">
            {product.imageIds.map((imageId, index) => (
              <li key={imageId}>
                <ProductThumbnail imageId={imageId} alt={`${product.name} (foto ${index + 1})`} size={200} />
              </li>
            ))}
          </ul>
        ) : null}
        {product.description ? <p className="whitespace-pre-line">{product.description}</p> : null}
        <section aria-labelledby="formats" className="grid gap-3">
          <SectionHeader id="formats" title="Formatos y precios" description="Escribe la cantidad del formato que quieras y añádelo al carrito." />
          <CatalogFormatList formats={product.formats} vatRateBp={product.vatRateBp} priceDisplay={priceDisplay} renderAction={renderAddToCart} />
        </section>
      </article>
    </AppShell>
  );
}
