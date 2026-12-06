import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CustomerEditForm } from "@/modules/customers/presentation/admin/customer-edit-form";
import { CustomerStatusActions } from "@/modules/customers/presentation/admin/customer-status-actions";
import { CustomerStatusBadge } from "@/modules/customers/presentation/customer-status-badge";
import { CustomerRouteForm } from "@/modules/delivery/presentation/admin/customer-route-form";
import { OrderList } from "@/modules/orders/presentation/order-list";
import { getContainer } from "@/server/container";
import { PageSkeleton } from "@/shared/ui/components/page-skeleton";
import { Separator } from "@/shared/ui/components/separator";
import { formatDate, formatDateTime } from "@/shared/ui/lib/format";
import { AppShell } from "../../../_components/app-shell";
import { requireAdminPage } from "../../../_components/guards";
import { approveAction, assignRouteAction, deactivateAction, reactivateAction, rejectAction, updateCustomerAction } from "./actions";

export const metadata: Metadata = { title: "Ficha de cliente" };

export default function CustomerDetailPage({ params }: PageProps<"/admin/clientes/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CustomerDetail params={params} />
    </Suspense>
  );
}

async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminPage();
  const { id } = await params;
  const container = getContainer();
  const [customerResult, priceListsResult, ordersResult, routesResult, routeResult] = await Promise.all([
    container.customers.getForAdmin(session, id),
    container.pricing.listPriceLists(session),
    container.orders.listCustomerOrders(session, id, {}),
    container.delivery.listRoutes(session),
    container.delivery.getCustomerRoute(session, id),
  ]);
  // Unknown or malformed ids look the same: not found.
  if (!customerResult.ok) notFound();
  const customer = customerResult.value;
  const currentRoute = routeResult.ok ? routeResult.value : null;
  // Inactive routes cannot be assigned, but the current one stays visible.
  const routes = routesResult.ok ? routesResult.value.filter((route) => route.isActive || route.id === currentRoute?.id) : [];
  const priceLists = priceListsResult.ok ? priceListsResult.value.map(({ id: listId, name }) => ({ id: listId, name })) : [];

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <Link href="/admin/clientes" className="text-muted-foreground text-sm underline-offset-4 hover:underline">
          ← Volver a clientes
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{customer.businessName}</h1>
          <CustomerStatusBadge status={customer.status} />
        </div>
        <dl className="text-muted-foreground grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          <dt>Alta</dt>
          <dd>{formatDate(customer.createdAt)}</dd>
          {customer.approvedAt ? (
            <>
              <dt>Aprobado</dt>
              <dd>{formatDateTime(customer.approvedAt)}</dd>
            </>
          ) : null}
          {customer.rejectedAt ? (
            <>
              <dt>Rechazado</dt>
              <dd>
                {formatDateTime(customer.rejectedAt)} — {customer.rejectionReason}
              </dd>
            </>
          ) : null}
          {customer.deactivatedAt ? (
            <>
              <dt>Desactivado</dt>
              <dd>{formatDateTime(customer.deactivatedAt)}</dd>
            </>
          ) : null}
        </dl>

        <section aria-labelledby="status-actions" className="grid gap-3">
          <h2 id="status-actions" className="text-lg font-medium">
            Estado de la cuenta
          </h2>
          <CustomerStatusActions
            // Remount after a status change so the forms reset for the new status.
            key={customer.status}
            status={customer.status}
            currentPriceListId={customer.priceListId}
            priceLists={priceLists}
            approve={approveAction.bind(null, customer.id)}
            reject={rejectAction.bind(null, customer.id)}
            deactivate={deactivateAction.bind(null, customer.id)}
            reactivate={reactivateAction.bind(null, customer.id)}
          />
        </section>

        <Separator />

        <section aria-labelledby="customer-route" className="grid gap-3">
          <h2 id="customer-route" className="text-lg font-medium">
            Reparto
          </h2>
          <CustomerRouteForm action={assignRouteAction.bind(null, customer.id)} routes={routes} currentRouteId={currentRoute?.id ?? null} />
        </section>

        <Separator />

        <section aria-labelledby="customer-data" className="grid gap-3">
          <h2 id="customer-data" className="text-lg font-medium">
            Datos del cliente
          </h2>
          <CustomerEditForm action={updateCustomerAction.bind(null, customer.id)} customer={customer} priceLists={priceLists} />
        </section>

        <Separator />

        <section aria-labelledby="customer-orders" className="grid gap-3">
          <h2 id="customer-orders" className="text-lg font-medium">
            Pedidos {ordersResult.ok ? `(${ordersResult.value.total})` : ""}
          </h2>
          <OrderList orders={ordersResult.ok ? ordersResult.value.items : []} href={(orderId) => `/admin/pedidos/${orderId}`} />
        </section>
      </div>
    </AppShell>
  );
}
