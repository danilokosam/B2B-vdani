import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MAX_IMAGES_PER_PRODUCT } from "@/modules/catalog";
import { FormatForm } from "@/modules/catalog/presentation/admin/format-form";
import { ImageUploadForm } from "@/modules/catalog/presentation/admin/image-upload-form";
import { ProductForm } from "@/modules/catalog/presentation/admin/product-form";
import { productImageUrl, UNIT_LABELS } from "@/modules/catalog/presentation/labels";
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
          <ul className="grid gap-3">
            {formats.map((format) => (
              <li key={format.id} className="rounded-lg border p-4" data-testid="format-item">
                <details>
                  <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                    <span className="font-medium">{format.name}</span>
                    <span className="text-muted-foreground text-sm">{UNIT_LABELS[format.unit]}</span>
                    {format.archivedAt ? <Badge variant="outline">Archivado</Badge> : null}
                    {!format.isAvailable ? <Badge variant="secondary">No disponible</Badge> : null}
                  </summary>
                  <div className="mt-4 grid gap-4">
                    <FormatForm
                      action={updateFormatAction.bind(null, product.id, format.id)}
                      format={format}
                      idPrefix={`format-${format.id}`}
                      submitLabel="Guardar formato"
                    />
                    {format.archivedAt ? (
                      <ActionButton action={restoreFormatAction.bind(null, product.id, format.id)} variant="outline" size="sm" className="justify-self-start">
                        Restaurar formato
                      </ActionButton>
                    ) : (
                      <ActionButton action={archiveFormatAction.bind(null, product.id, format.id)} variant="outline" size="sm" className="justify-self-start">
                        Archivar formato
                      </ActionButton>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
          {!archived ? (
            <div className="grid gap-3 rounded-lg border border-dashed p-4">
              <h3 className="font-medium">Añadir formato</h3>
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
