import type { Metadata } from "next";
import { Suspense } from "react";
import { RouteForm } from "@/modules/delivery/presentation/admin/route-form";
import { getContainer } from "@/server/container";
import { Badge } from "@/shared/ui/components/badge";
import { PageSkeleton } from "../../_components/page-skeleton";
import { Separator } from "@/shared/ui/components/separator";
import { AppShell } from "../../_components/app-shell";
import { requireAdminPage } from "../../_components/guards";
import { createRouteAction, updateRouteAction } from "./actions";
import { PageHeader, SectionHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../_components/page-help";

export const metadata: Metadata = { title: "Rutas" };

export default function RoutesPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <RoutesContent />
    </Suspense>
  );
}

async function RoutesContent() {
  const session = await requireAdminPage();
  const result = await getContainer().delivery.listRoutes(session);
  if (!result.ok) throw new Error(result.error.code);
  const routes = result.value;

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <PageHeader title="Rutas de reparto" {...helpFor("/admin/rutas")} />
        <section aria-labelledby="new-route" className="grid gap-3 rounded-lg border p-4">
          <SectionHeader id="new-route" title="Nueva ruta" description="Crea una ruta y después asígnala a los clientes desde su ficha." />
          <RouteForm action={createRouteAction} idPrefix="new-route" submitLabel="Crear ruta" />
        </section>
        <Separator />
        {routes.length === 0 ? (
          <p className="text-muted-foreground text-sm">Todavía no hay rutas.</p>
        ) : (
          <ul className="grid gap-4" aria-label="Rutas" data-tour="route-list">
            {routes.map((route) => (
              <li key={route.id} className="grid gap-2 rounded-lg border p-4" data-testid="route-row">
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium">{route.name}</span>
                  {!route.isActive ? <Badge variant="outline">Desactivada</Badge> : null}
                  <span className="text-muted-foreground">{route.customerCount === 1 ? "1 cliente" : `${route.customerCount} clientes`}</span>
                </p>
                <RouteForm action={updateRouteAction.bind(null, route.id)} route={route} idPrefix={`route-${route.id}`} submitLabel="Guardar" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
