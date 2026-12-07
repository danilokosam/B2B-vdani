import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/shared/ui/components/badge";
import type { CatalogProductView } from "../../application/customer-catalog";
import { productImageUrl } from "../labels";
import { CatalogFormatList, type CatalogFormatListProps } from "./catalog-format-list";

export function ProductThumbnail({ imageId, alt, size }: { readonly imageId: string | undefined; readonly alt: string; readonly size: number }) {
  if (!imageId) {
    return (
      <div className="bg-muted text-muted-foreground grid shrink-0 place-items-center rounded-md text-xs" style={{ width: size, height: size }}>
        Sin foto
      </div>
    );
  }
  // unoptimized: the image route needs the user's session cookie, which the optimizer would not send.
  return <Image unoptimized src={productImageUrl(imageId)} alt={alt} width={size} height={size} className="shrink-0 rounded-md object-cover" style={{ width: size, height: size }} />;
}

export function CatalogGrid({
  products,
  priceDisplay,
  renderAction,
}: {
  readonly products: readonly CatalogProductView[];
  readonly priceDisplay: CatalogFormatListProps["priceDisplay"];
  readonly renderAction?: CatalogFormatListProps["renderAction"];
}) {
  if (products.length === 0) {
    return <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">No hay productos que coincidan con la búsqueda.</p>;
  }
  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {products.map((product, index) => (
        <li key={product.id} className="link-card bg-card grid content-start gap-3 rounded-lg border p-4" data-tour={index === 0 ? "first-item" : undefined}>
          <div className="flex gap-3">
            <ProductThumbnail imageId={product.imageIds[0]} alt={product.name} size={72} />
            <div className="grid content-start gap-1">
              <Link href={`/catalogo/${product.id}`} className="link-card-target font-medium">
                {product.name}
              </Link>
              <p className="text-muted-foreground text-xs">Ref. {product.sku}</p>
              {!product.isAvailable ? <Badge variant="secondary">No disponible temporalmente</Badge> : null}
            </div>
          </div>
          {/* Out of the card link: adjusting a quantity must never open the product. */}
          <div className="link-card-ignore">
            <CatalogFormatList formats={product.formats} vatRateBp={product.vatRateBp} priceDisplay={priceDisplay} renderAction={renderAction} />
          </div>
        </li>
      ))}
    </ul>
  );
}
