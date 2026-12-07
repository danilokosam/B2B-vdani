import Link from "next/link";
import { formatEuros } from "@/shared/ui/lib/money-format";
import { formatDate } from "@/shared/ui/lib/format";
import { cn } from "@/shared/ui/lib/utils";
import type { OrderSummary } from "../application/ports";
import { formatShortDate } from "./labels";
import { OrderStatusBadge } from "./status-badge";

/** Order cards; `href` decides where each order links to (customer or admin pages). */
export function OrderList({ orders, href }: { readonly orders: readonly OrderSummary[]; readonly href?: (id: string) => string }) {
  if (orders.length === 0) {
    return <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">Todavía no hay pedidos.</p>;
  }
  return (
    <ul className="grid gap-3" aria-label="Pedidos">
      {orders.map((order, index) => (
        <li
          key={order.id}
          className={cn("bg-card grid gap-1 rounded-lg border p-4 sm:grid-cols-[1fr_auto] sm:items-center", href && "link-card")}
          data-testid="order-row"
          data-tour={index === 0 ? "first-item" : undefined}
        >
          <div className="grid gap-1">
            <div className="flex flex-wrap items-center gap-2">
              {href ? (
                <Link href={href(order.id)} className="link-card-target font-medium">
                  {order.orderNumber}
                </Link>
              ) : (
                <span className="font-medium">{order.orderNumber}</span>
              )}
              <OrderStatusBadge status={order.status} />
            </div>
            <p className="text-muted-foreground text-xs">
              Pedido el {formatDate(order.placedAt)} · Entrega {formatShortDate(order.requestedDeliveryDate)} ·{" "}
              {order.itemCount === 1 ? "1 producto" : `${order.itemCount} productos`}
            </p>
          </div>
          <p className="font-semibold sm:text-right">{formatEuros(order.total)}</p>
        </li>
      ))}
    </ul>
  );
}
