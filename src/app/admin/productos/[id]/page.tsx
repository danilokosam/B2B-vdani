import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MAX_IMAGES_PER_PRODUCT } from "@/modules/catalog";
import { FormatForm } from "@/modules/catalog/presentation/admin/format-form";
import { FormatCard } from "@/modules/catalog/presentation/admin/format-card";
import { ImageUploadForm } from "@/modules/catalog/presentation/admin/image-upload-form";
import { ProductForm } from "@/modules/catalog/presentation/admin/product-form";
import { productImageUrl } from "@/modules/catalog/presentation/labels";
import { Archive, ArchiveRestore, Plus } from "lucide-react";
import { getContainer } from "@/server/container";
import { ActionButton } from "@/shared/ui/components/action-button";
import { Badge } from "@/shared/ui/components/badge";
import { PageSkeleton } from "../../../_components/page-skeleton";
import { Separator } from "@/shared/ui/components/separator";
import { AppShell } from "../../../_components/app-shell";
import { requireAdminPage } from "../../../_components/guards";
import {
  archiveFormatAction,
  archiveProductAction,
  createFormatAction,
  deleteImageAction,
  restoreFormatAction,
  restoreProductAction,
  updateFormatAction,
  updateProductAction,
  uploadImageAction,
} from "./actions";
import { BackLink } from "@/shared/ui/components/back-link";
import { PageHeader, SectionHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../../_components/page-help";

export const metadata: Metadata = { title: "Ficha de producto" };

export default function ProductDetailPage({ params }: PageProps<"/admin/productos/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <ProductDetail params={params} />
    </Suspense>
  );
}

async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminPage();
  const { id } = await params;
  const result = await getContainer().catalog.getProduct(session, id);
  if (!result.ok) notFound();
  const { product, formats, images } = result.value;
  const archived = product.archivedAt !== null;

  return (
    <AppShell session={session}>
      <div className="grid gap-8">
        <BackLink href="/admin/productos">Volver a productos</BackLink>
        <PageHeader
          title={product.name}
          {...helpFor("/admin/productos/[id]")}
          meta={archived ? <Badge variant="outline">Archivado</Badge> : null}
          actions={
          archived ? (
            <ActionButton action={restoreProductAction.bind(null, product.id)} variant="outline" pendingLabel="Restaurando…">
              Restaurar producto
            </ActionButton>
          ) : (
            <ActionButton
              action={archiveProductAction.bind(null, product.id)}
              variant="outline"
              pendingLabel="Archivando…"
              confirmMessage="El producto dejará de verse en el catálogo. ¿Archivarlo?"
            >
              Archivar producto
            </ActionButton>
          )
          }
        />

        <section aria-labelledby="product-data" className="grid max-w-2xl gap-3">
          <SectionHeader id="product-data" title="Datos del producto" description="Nombre, descripción, IVA y si está disponible para pedir." />
          <ProductForm action={updateProductAction.bind(null, product.id)} product={product} submitLabel="Guardar producto" />
        </section>

        <Separator />

        <section aria-labelledby="formats" className="grid gap-4">
          <SectionHeader id="formats" title="Formatos de venta" description="Cómo se vende el producto: paquete, caja, kilo… El precio de cada formato se pone en «Tarifas»." help={<p>Mínimo: la cantidad más pequeña que se puede pedir. Incremento: de cuánto en cuánto se pide (por ejemplo, de 1 en 1 o de 0,5 en 0,5 kg).</p>} />
          {formats.length === 0 ? <p className="text-muted-foreground text-sm">Este producto aún no tiene formatos.</p> : null}
          <ul className="grid gap-3" aria-label="Formatos del producto">
            {formats.map((format) => (
              <FormatCard key={format.id} format={format}>
                <FormatForm
                  action={updateFormatAction.bind(null, product.id, format.id)}
                  format={format}
                  idPrefix={`format-${format.id}`}
                  submitLabel="Guardar formato"
                />
                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  <p className="text-muted-foreground max-w-prose text-sm">
                    {format.archivedAt
                      ? "Archivado: no se ve en el catálogo. Restáuralo para volver a venderlo."
                      : "¿Ya no lo vendes? Archívalo: deja de verse en el catálogo y los pedidos hechos no cambian."}
                  </p>
                  {format.archivedAt ? (
                    <ActionButton action={restoreFormatAction.bind(null, product.id, format.id)} variant="outline" size="sm">
                      <ArchiveRestore aria-hidden />
                      Restaurar formato
                    </ActionButton>
                  ) : (
                    <ActionButton action={archiveFormatAction.bind(null, product.id, format.id)} variant="outline" size="sm">
                      <Archive aria-hidden />
                      Archivar formato
                    </ActionButton>
                  )}
                </div>
              </FormatCard>
            ))}
          </ul>
          {!archived ? (
            <div className="bg-muted/20 grid gap-4 rounded-lg border border-dashed p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="bg-primary text-primary-foreground grid size-8 shrink-0 place-items-center rounded-lg">
                  <Plus className="size-4" aria-hidden />
                </span>
                <div className="grid gap-0.5">
                  <h3 className="font-semibold">Añadir formato</h3>
                  <p className="text-muted-foreground text-sm">Otra forma de vender este producto: una caja, otro tamaño de paquete, a granel…</p>
                </div>
              </div>
              <FormatForm action={createFormatAction.bind(null, product.id)} idPrefix="new-format" submitLabel="Añadir formato" resetOnSuccess />
            </div>
          ) : null}
        </section>

        <Separator />

        <section aria-labelledby="images" className="grid gap-4">
          <h2 id="images" className="text-lg font-medium">
            Fotos ({images.length}/{MAX_IMAGES_PER_PRODUCT})
          </h2>
          {images.length > 0 ? (
            <ul className="flex flex-wrap gap-4">
              {images.map((image) => (
                <li key={image.id} className="grid gap-2">
                  {/* unoptimized: the image route requires the admin's session cookie. */}
                  <Image unoptimized src={productImageUrl(image.id)} alt={image.altText ?? product.name} width={160} height={160} className="rounded-md object-cover" style={{ width: 160, height: 160 }} />
                  <ActionButton action={deleteImageAction.bind(null, image.id)} variant="outline" size="sm" confirmMessage="¿Eliminar esta imagen?">
                    Eliminar
                  </ActionButton>
                </li>
              ))}
            </ul>
          ) : null}
          {!archived && images.length < MAX_IMAGES_PER_PRODUCT ? <ImageUploadForm action={uploadImageAction.bind(null, product.id)} /> : null}
        </section>
      </div>
    </AppShell>
  );
}
