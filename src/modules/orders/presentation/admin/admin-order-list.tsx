import Link from "next/link";
import { formatDate } from "@/shared/ui/lib/format";
import { formatEuros } from "@/shared/ui/lib/money-format";
import type { AdminOrderSummary } from "../../application/ports";
import { formatShortDate } from "../labels";
import { OrderStatusBadge } from "../status-badge";

/** Orders of every customer for the admin dashboard. */
export function AdminOrderList({ orders }: { readonly orders: readonly AdminOrderSummary[] }) {
  if (orders.length === 0) {
    return <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">No hay pedidos con estos filtros.</p>;
  }
  return (
    <ul className="grid gap-3" aria-label="Pedidos">
      {orders.map((order, index) => (
        <li
          key={order.id}
          className="link-card bg-card grid gap-1 rounded-lg border p-4 sm:grid-cols-[1fr_auto] sm:items-center"
          data-testid="admin-order-row"
          data-tour={index === 0 ? "first-item" : undefined}
        >
          <div className="grid gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/admin/pedidos/${order.id}`} className="link-card-target font-medium">
                {order.orderNumber}
              </Link>
              <OrderStatusBadge status={order.status} />
            </div>
            <p className="text-sm">{order.customerBusinessName}</p>
            <p className="text-muted-foreground text-xs">
              Entrega {formatShortDate(order.requestedDeliveryDate)} · Pedido el {formatDate(order.placedAt)} ·{" "}
              {order.itemCount === 1 ? "1 producto" : `${order.itemCount} productos`}
            </p>
          </div>
          <p className="font-semibold sm:text-right">{formatEuros(order.total)}</p>
        </li>
      ))}
    </ul>
  );
}
