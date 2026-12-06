import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { UNIT_SHORT } from "@/modules/catalog/presentation/labels";
import { OrderDeliveryNotes } from "@/modules/delivery/presentation/admin/order-delivery-notes";
import { StatusChangeForm } from "@/modules/orders/presentation/admin/status-change-form";
import { formatLongDate, ORDER_STATUS_LABELS } from "@/modules/orders/presentation/labels";
import { OrderStatusBadge } from "@/modules/orders/presentation/status-badge";
import { TotalsSummary } from "@/modules/orders/presentation/totals-summary";
import { getContainer } from "@/server/container";
import { Quantity } from "@/shared/kernel/quantity";
import { PageSkeleton } from "@/shared/ui/components/page-skeleton";
import { Separator } from "@/shared/ui/components/separator";
import { formatDateTime } from "@/shared/ui/lib/format";
import { formatEuros, formatPercentFromBasisPoints, formatQuantity } from "@/shared/ui/lib/money-format";
import { AppShell } from "../../../_components/app-shell";
import { requireAdminPage } from "../../../_components/guards";
import { changeStatusAction, createDeliveryNoteAction } from "./actions";

export const metadata: Metadata = { title: "Pedido" };

const ROLE_LABELS: Readonly<Record<string, string>> = { ADMIN: "administración", CUSTOMER: "cliente" };

export default function AdminOrderPage({ params }: PageProps<"/admin/pedidos/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrderContent params={params} />
    </Suspense>
  );
}

async function OrderContent({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminPage();
  const { id } = await params;
  const container = getContainer();
  const [result, notesResult] = await Promise.all([container.orders.getForAdmin(session, id), container.delivery.getOrderNotes(session, id)]);
  if (!result.ok) notFound();
  const order = result.value;
  const address = order.deliveryAddress;
  const routeResult = await container.delivery.getCustomerRoute(session, order.customerId);
  const route = routeResult.ok ? routeResult.value : null;

  return (
    <AppShell session={session}>
      <article className="grid gap-6">
        <Link href="/admin/pedidos" className="text-muted-foreground text-sm underline-offset-4 hover:underline">
          ← Pedidos
        </Link>
        <header className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Pedido {order.orderNumber}</h1>
          <OrderStatusBadge status={order.status} />
        </header>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Cliente</dt>
            <dd>
              <Link href={`/admin/clientes/${order.customerId}`} className="font-medium underline-offset-4 hover:underline">
                {order.customerBusinessName}
              </Link>{" "}
              <span className="text-muted-foreground">({order.customerTaxId})</span>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Fecha de entrega</dt>
            <dd className="font-medium first-letter:uppercase">{formatLongDate(order.requestedDeliveryDate)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Dirección de entrega</dt>
            <dd>
              {address.addressLine}, {address.postalCode} {address.city} ({address.province})
              {address.instructions ? <span className="text-muted-foreground block">{address.instructions}</span> : null}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Ruta actual del cliente</dt>
            <dd>{route?.name ?? "Sin ruta"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Realizado</dt>
            <dd>{formatDateTime(order.placedAt)}</dd>
          </div>
          {order.notes ? (
            <div>
              <dt className="text-muted-foreground">Observaciones del cliente</dt>
              <dd className="whitespace-pre-line">{order.notes}</dd>
            </div>
          ) : null}
        </dl>

        {order.nextStatuses.length > 0 ? (
          <section aria-labelledby="status" className="grid gap-3">
            <h2 id="status" className="text-lg font-medium">
              Cambiar estado
            </h2>
            <StatusChangeForm key={order.status} action={changeStatusAction.bind(null, order.id)} options={order.nextStatuses} />
          </section>
        ) : null}

        <section aria-labelledby="items" className="grid gap-3">
          <h2 id="items" className="text-lg font-medium">
            Productos
          </h2>
          <ul className="divide-y rounded-lg border">
            {order.items.map((item) => (
              <li key={item.id} className="grid gap-1 p-3 sm:grid-cols-[1fr_auto]" data-testid="order-item">
                <div>
                  <p className="font-medium">
                    {item.productName} · {item.formatName} <span className="text-muted-foreground text-xs">Ref. {item.sku}</span>
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {formatQuantity(Quantity.fromMilli(item.quantityMilli).toDecimalString())} {UNIT_SHORT[item.unit]} × {formatEuros(item.unitPrice)} · IVA{" "}
                    {formatPercentFromBasisPoints(item.vatRateBp)}
                    {item.nominalWeightMilli !== null
                      ? ` · ≈ ${formatQuantity(Quantity.fromMilli(item.nominalWeightMilli).toDecimalString())} kg/${UNIT_SHORT[item.unit]}`
                      : ""}
                  </p>
                </div>
                <p className="font-semibold sm:text-right">{formatEuros(item.lineNet)}</p>
              </li>
            ))}
          </ul>
          <TotalsSummary taxBase={order.taxBase} breakdown={order.breakdown} vatTotal={order.vatTotal} total={order.total} />
        </section>

        <Separator />
        <section aria-labelledby="notes" className="grid gap-3">
          <h2 id="notes" className="text-lg font-medium">
            Albaranes
          </h2>
          {notesResult.ok ? <OrderDeliveryNotes summary={notesResult.value} createAction={createDeliveryNoteAction.bind(null, order.id)} /> : null}
        </section>

        <Separator />
        <section aria-labelledby="history" className="grid gap-2">
          <h2 id="history" className="text-lg font-medium">
            Historial
          </h2>
          <ol className="grid gap-1 text-sm">
            {order.history.map((entry, index) => (
              <li key={index}>
                <span className="text-muted-foreground">{formatDateTime(entry.changedAt)}</span> · {ORDER_STATUS_LABELS[entry.toStatus]}{" "}
                <span className="text-muted-foreground">({ROLE_LABELS[entry.changedByRole] ?? entry.changedByRole})</span>
                {entry.reason ? <span className="text-muted-foreground"> — {entry.reason}</span> : null}
              </li>
            ))}
          </ol>
        </section>
      </article>
    </AppShell>
  );
}
