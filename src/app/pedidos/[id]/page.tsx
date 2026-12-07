import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { UNIT_SHORT } from "@/modules/catalog/presentation/labels";
import { CancelOrderForm } from "@/modules/orders/presentation/customer/cancel-order-form";
import { formatLongDate, ORDER_STATUS_LABELS } from "@/modules/orders/presentation/labels";
import { OrderStatusBadge } from "@/modules/orders/presentation/status-badge";
import { TotalsSummary } from "@/modules/orders/presentation/totals-summary";
import { grossUnitPrice } from "@/modules/pricing";
import { getContainer } from "@/server/container";
import { ActionButton } from "@/shared/ui/components/action-button";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/components/alert";
import { PageSkeleton } from "../../_components/page-skeleton";
import { Separator } from "@/shared/ui/components/separator";
import { formatDateTime } from "@/shared/ui/lib/format";
import { formatEuros, formatPercentFromBasisPoints, formatQuantity } from "@/shared/ui/lib/money-format";
import { Quantity } from "@/shared/kernel/quantity";
import { AppShell } from "../../_components/app-shell";
import { requireActiveCustomerPage } from "../../_components/guards";
import { getPriceDisplay } from "../../_components/price-display";
import { cancelOrderAction, repeatOrderAction } from "./actions";
import { BackLink } from "@/shared/ui/components/back-link";
import { PageHeader, SectionHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../_components/page-help";

export const metadata: Metadata = { title: "Pedido" };

export default function OrderPage({ params, searchParams }: PageProps<"/pedidos/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <OrderContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function OrderContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireActiveCustomerPage();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [result, priceDisplay] = await Promise.all([getContainer().orders.getMyOrder(session, id), getPriceDisplay(session)]);
  // Another customer's order looks exactly like a missing one.
  if (!result.ok) notFound();
  const order = result.value;
  const address = order.deliveryAddress;

  return (
    <AppShell session={session}>
      <article className="grid gap-6">
        <BackLink href="/pedidos">Mis pedidos</BackLink>
        {query.nuevo === "1" ? (
          <Alert variant="success">
            <AlertTitle>Pedido enviado</AlertTitle>
            <AlertDescription>Hemos recibido tu pedido {order.orderNumber}. Te avisaremos cuando lo confirmemos.</AlertDescription>
          </Alert>
        ) : null}
        <PageHeader title={`Pedido ${order.orderNumber}`} {...helpFor("/pedidos/[id]")} meta={<OrderStatusBadge status={order.status} />} />
        <dl className="grid gap-3 text-sm sm:grid-cols-2" data-tour="order-summary">
          <div>
            <dt className="text-muted-foreground">Fecha de entrega</dt>
            <dd className="font-medium first-letter:uppercase">{formatLongDate(order.requestedDeliveryDate)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Realizado</dt>
            <dd>{formatDateTime(order.placedAt)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Dirección de entrega</dt>
            <dd>
              {address.addressLine}, {address.postalCode} {address.city} ({address.province})
              {address.instructions ? <span className="text-muted-foreground block">{address.instructions}</span> : null}
            </dd>
          </div>
          {order.notes ? (
            <div>
              <dt className="text-muted-foreground">Observaciones</dt>
              <dd className="whitespace-pre-line">{order.notes}</dd>
            </div>
          ) : null}
        </dl>

        <section aria-labelledby="items" className="grid gap-3">
          <SectionHeader id="items" title="Productos" description="Lo que pediste, con los precios del momento del pedido." />
          <ul className="divide-y rounded-lg border">
            {order.items.map((item) => (
              <li key={`${item.formatId}`} className="grid gap-1 p-3 sm:grid-cols-[1fr_auto]" data-testid="order-item">
                <div>
                  <p className="font-medium">
                    {item.productName} · {item.formatName}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {formatQuantity(Quantity.fromMilli(item.quantityMilli).toDecimalString())} {UNIT_SHORT[item.unit]} ×{" "}
                    {priceDisplay === "VAT_INCLUSIVE"
                      ? `${formatEuros(grossUnitPrice(item.unitPrice, item.vatRateBp))} IVA incl. (${formatEuros(item.unitPrice)} sin IVA)`
                      : formatEuros(item.unitPrice)}{" "}
                    · IVA {formatPercentFromBasisPoints(item.vatRateBp)}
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

        <section aria-labelledby="history" className="grid gap-2">
          <SectionHeader id="history" title="Historial" description="Cada cambio de estado de tu pedido." />
          <ol className="grid gap-1 text-sm">
            {order.history.map((entry, index) => (
              <li key={index}>
                <span className="text-muted-foreground">{formatDateTime(entry.changedAt)}</span> · {ORDER_STATUS_LABELS[entry.toStatus]}
                {entry.reason ? <span className="text-muted-foreground"> — {entry.reason}</span> : null}
              </li>
            ))}
          </ol>
        </section>

        <Separator />
        <div className="grid gap-4 sm:grid-cols-2 sm:items-start" data-tour="order-actions">
          <div className="grid gap-2">
            <ActionButton action={repeatOrderAction.bind(null, order.id)} variant="outline" pendingLabel="Añadiendo…" className="justify-self-start">
              Repetir pedido
            </ActionButton>
            <p className="text-muted-foreground text-xs">
              Añade estos productos al <Link href="/carrito" className="underline underline-offset-4">carrito</Link> con los precios de hoy.
            </p>
          </div>
          {order.canCancel ? <CancelOrderForm action={cancelOrderAction.bind(null, order.id)} /> : null}
        </div>
      </article>
    </AppShell>
  );
}
