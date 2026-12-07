import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CustomerEditForm } from "@/modules/customers/presentation/admin/customer-edit-form";
import { CustomerStatusActions } from "@/modules/customers/presentation/admin/customer-status-actions";
import { CustomerStatusBadge } from "@/modules/customers/presentation/customer-status-badge";
import { CustomerRouteForm } from "@/modules/delivery/presentation/admin/customer-route-form";
import { OrderList } from "@/modules/orders/presentation/order-list";
import { getContainer } from "@/server/container";
import { PageSkeleton } from "../../../_components/page-skeleton";
import { Separator } from "@/shared/ui/components/separator";
import { formatDate, formatDateTime } from "@/shared/ui/lib/format";
import { AppShell } from "../../../_components/app-shell";
import { requireAdminPage } from "../../../_components/guards";
import { approveAction, assignRouteAction, deactivateAction, reactivateAction, rejectAction, updateCustomerAction } from "./actions";
import { BackLink } from "@/shared/ui/components/back-link";
import { PageHeader, SectionHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../../_components/page-help";

export const metadata: Metadata = { title: "Ficha de cliente" };

export default function CustomerDetailPage({ params }: PageProps<"/admin/clientes/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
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
        <BackLink href="/admin/clientes">Volver a clientes</BackLink>
        <PageHeader title={customer.businessName} {...helpFor("/admin/clientes/[id]")} meta={<CustomerStatusBadge status={customer.status} />} />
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
          <SectionHeader id="status-actions" title="Estado de la cuenta" description="Aprueba o rechaza la solicitud, o activa y desactiva la cuenta." help={<p>Al aprobar, elige la tarifa: decide los precios que verá el cliente. Un cliente desactivado no puede hacer pedidos, pero se conserva su historial.</p>} />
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
          <SectionHeader id="customer-route" title="Reparto" description="La ruta en la que se entrega a este cliente." />
          <CustomerRouteForm action={assignRouteAction.bind(null, customer.id)} routes={routes} currentRouteId={currentRoute?.id ?? null} />
        </section>

        <Separator />

        <section aria-labelledby="customer-data" className="grid gap-3">
          <SectionHeader id="customer-data" title="Datos del cliente" description="Datos fiscales y de contacto. Corrígelos si el cliente te lo pide." />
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
