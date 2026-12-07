import Link from "next/link";
import { Badge } from "@/shared/ui/components/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/components/table";
import { formatPercentFromBasisPoints } from "@/shared/ui/lib/money-format";
import type { ProductSummary } from "../../application/ports";

const href = (id: string) => `/admin/productos/${id}`;

function Availability({ product }: { readonly product: ProductSummary }) {
  if (product.archivedAt) return <Badge variant="outline">Archivado</Badge>;
  return product.isAvailable ? <Badge>Disponible</Badge> : <Badge variant="secondary">No disponible</Badge>;
}

/** Cards on small screens, a table from `md` up. */
export function ProductList({ products }: { readonly products: readonly ProductSummary[] }) {
  if (products.length === 0) {
    return <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">No hay productos que coincidan.</p>;
  }
  return (
    <>
      <ul className="grid gap-3 md:hidden">
        {products.map((product) => (
          <li key={product.id} className="link-card bg-card rounded-lg border p-4">
            <div className="flex items-start justify-between gap-2">
              <Link href={href(product.id)} className="link-card-target font-medium">
                {product.name}
              </Link>
              <Availability product={product} />
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              {product.sku} · {product.formatCount} formatos · IVA {formatPercentFromBasisPoints(product.vatRateBp)}
            </p>
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Producto</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Formatos</TableHead>
              <TableHead>IVA</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((product) => (
              <TableRow key={product.id} className="link-card">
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
