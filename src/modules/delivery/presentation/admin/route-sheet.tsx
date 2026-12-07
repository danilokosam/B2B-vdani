import Link from "next/link";
import type { ReactNode } from "react";
import { formatEuros } from "@/shared/ui/lib/money-format";
import type { RouteSheet as Sheet } from "../../application/routes";

/** The day's orders grouped by each customer's current route (no optimization, ADR-0020). */
export function RouteSheet({ sheet, renderStatus }: { readonly sheet: Sheet; readonly renderStatus: (status: string) => ReactNode }) {
  if (sheet.groups.length === 0) {
    return <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">No hay pedidos para este día.</p>;
  }
  return (
    <div className="grid gap-6">
      {sheet.groups.map((group) => (
        <section key={group.route?.id ?? "none"} aria-label={group.route?.name ?? "Sin ruta"} className="grid gap-2" data-testid="route-group">
          <h2 className="text-lg font-medium">
            {group.route?.name ?? "Sin ruta"}{" "}
            <span className="text-muted-foreground text-sm font-normal">
              ({group.orders.length === 1 ? "1 pedido" : `${group.orders.length} pedidos`})
            </span>
          </h2>
          <ol className="divide-y rounded-lg border">
            {group.orders.map((order) => {
              const address = order.deliveryAddress;
              return (
                <li key={order.id} className="link-card hover:bg-muted/50 grid gap-1 p-3 sm:grid-cols-[1fr_auto]" data-testid="route-order">
                  <div className="grid gap-0.5">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{order.customerBusinessName}</span>
                      {renderStatus(order.status)}
                    </p>
                    <p className="text-sm">
                      {address.addressLine}, {address.postalCode} {address.city} ({address.province})
                    </p>
                    {address.instructions ? <p className="text-muted-foreground text-xs">{address.instructions}</p> : null}
                  </div>
                  <div className="text-sm sm:text-right">
                    <Link href={`/admin/pedidos/${order.id}`} className="link-card-target font-medium">
                      {order.orderNumber}
                    </Link>
                    <p className="text-muted-foreground text-xs">
                      {order.itemCount === 1 ? "1 producto" : `${order.itemCount} productos`} · {formatEuros(order.total)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
