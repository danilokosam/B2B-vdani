import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/shared/ui/components/badge";
import { HelpTip } from "@/shared/ui/components/help-tip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/components/table";
import { formatPercentFromBasisPoints } from "@/shared/ui/lib/money-format";
import type { ProductSummary } from "../../application/ports";

const href = (id: string) => `/admin/productos/${id}`;

function Availability({ product }: { readonly product: ProductSummary }) {
  if (product.archivedAt) return <Badge variant="outline">Archivado</Badge>;
  return product.isAvailable ? <Badge>Disponible</Badge> : <Badge variant="secondary">No disponible</Badge>;
}

/** A column name with an "i" that explains the term (ADR-0029). */
function TermHead({ label, tour, children }: { readonly label: string; readonly tour: string; readonly children: ReactNode }) {
  return (
    <TableHead data-tour={tour}>
      <span className="inline-flex items-center gap-1">
        {label}
        <HelpTip topic={label} icon="info">
          {children}
        </HelpTip>
      </span>
    </TableHead>
  );
}

/** Cards on small screens, a table from `md` up. */
export function ProductList({ products }: { readonly products: readonly ProductSummary[] }) {
  if (products.length === 0) {
    return <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">No hay productos que coincidan.</p>;
  }
  return (
    <>
      <ul className="grid gap-3 md:hidden">
        {products.map((product, index) => (
          <li key={product.id} className="link-card bg-card rounded-lg border p-4" data-tour={index === 0 ? "product-card" : undefined}>
            <div className="flex items-start justify-between gap-2">
              <Link href={href(product.id)} className="link-card-target font-medium">
                {product.name}
              </Link>
              <Availability product={product} />
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              {product.sku} · {product.formatCount} {product.formatCount === 1 ? "formato" : "formatos"} · IVA {formatPercentFromBasisPoints(product.vatRateBp)}
            </p>
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Producto</TableHead>
              <TermHead label="SKU" tour="col-sku">
                La referencia interna del producto, por ejemplo ARE-CHO. No se repite y aparece en la lista de preparación y en los albaranes.
              </TermHead>
              <TermHead label="Formatos" tour="col-formats">
                Las formas en que se vende (paquete, caja, kilo…). Cada una tiene su unidad, su cantidad mínima y de cuánto en cuánto se pide.
              </TermHead>
              <TermHead label="IVA" tour="col-vat">
                El tipo de IVA del producto. Los precios se guardan sin IVA; el IVA se suma en el pedido.
              </TermHead>
              <TermHead label="Estado" tour="col-status">
                <ul>
                  <li>«Disponible»: se puede pedir.</li>
                  <li>«No disponible»: el cliente lo ve marcado, pero no puede pedirlo.</li>
                  <li>«Archivado»: ya no aparece en el catálogo.</li>
                </ul>
              </TermHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((product, index) => (
              <TableRow key={product.id} className="link-card" data-tour={index === 0 ? "first-product" : undefined}>
                <TableCell className="font-medium">
                  <Link href={href(product.id)} className="link-card-target">
                    {product.name}
                  </Link>
                </TableCell>
                <TableCell>{product.sku}</TableCell>
                <TableCell>{product.formatCount}</TableCell>
                <TableCell>{formatPercentFromBasisPoints(product.vatRateBp)}</TableCell>
                <TableCell>
                  <Availability product={product} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
