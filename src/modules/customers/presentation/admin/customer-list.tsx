import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/components/table";
import { formatDate } from "@/shared/ui/lib/format";
import type { CustomerSummary } from "../../application/ports";
import { CustomerStatusBadge } from "../customer-status-badge";
import { BUSINESS_TYPE_LABELS } from "../labels";

const detailHref = (id: string) => `/admin/clientes/${id}`;

/** Cards on small screens, a table from `md` up (mobile-first). */
export function CustomerList({ customers }: { readonly customers: readonly CustomerSummary[] }) {
  if (customers.length === 0) {
    return <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">No hay clientes que coincidan con el filtro.</p>;
  }
  return (
    <>
      <ul className="grid gap-3 md:hidden">
        {customers.map((customer, index) => (
          <li key={customer.id} className="link-card bg-card rounded-lg border p-4" data-tour={index === 0 ? "first-item" : undefined}>
            <div className="flex items-start justify-between gap-2">
              <Link href={detailHref(customer.id)} className="link-card-target font-medium">
                {customer.businessName}
              </Link>
              <CustomerStatusBadge status={customer.status} />
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              {customer.taxId} · {BUSINESS_TYPE_LABELS[customer.businessType]}
            </p>
            <p className="text-muted-foreground text-sm">
              {customer.contactName} · {customer.phone}
            </p>
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Negocio</TableHead>
              <TableHead>CIF/NIF</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Contacto</TableHead>
              <TableHead>Alta</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {customers.map((customer, index) => (
              <TableRow key={customer.id} className="link-card" data-tour={index === 0 ? "first-item" : undefined}>
                <TableCell className="font-medium">
                  <Link href={detailHref(customer.id)} className="link-card-target">
                    {customer.businessName}
                  </Link>
                </TableCell>
                <TableCell>{customer.taxId}</TableCell>
                <TableCell>{BUSINESS_TYPE_LABELS[customer.businessType]}</TableCell>
                <TableCell>
                  {customer.contactName}
                  <span className="text-muted-foreground block text-xs">{customer.email}</span>
                </TableCell>
                <TableCell>{formatDate(customer.createdAt)}</TableCell>
                <TableCell>
                  <CustomerStatusBadge status={customer.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
