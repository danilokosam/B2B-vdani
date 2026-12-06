import type { Metadata } from "next";
import { Suspense } from "react";
import { RouteForm } from "@/modules/delivery/presentation/admin/route-form";
import { getContainer } from "@/server/container";
import { Badge } from "@/shared/ui/components/badge";
import { PageSkeleton } from "@/shared/ui/components/page-skeleton";
import { Separator } from "@/shared/ui/components/separator";
import { AppShell } from "../../_components/app-shell";
import { requireAdminPage } from "../../_components/guards";
import { createRouteAction, updateRouteAction } from "./actions";

export const metadata: Metadata = { title: "Rutas" };

export default function RoutesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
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
        <div className="grid gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Rutas de reparto</h1>
          <p className="text-muted-foreground text-sm">
            Agrupan clientes para el reparto. Cada cliente tiene como mucho una ruta; se asigna en su ficha. Las rutas no se borran: se desactivan.
          </p>
        </div>
        <section aria-labelledby="new-route" className="grid gap-3 rounded-lg border p-4">
          <h2 id="new-route" className="text-lg font-medium">
            Nueva ruta
          </h2>
          <RouteForm action={createRouteAction} idPrefix="new-route" submitLabel="Crear ruta" />
        </section>
        <Separator />
        {routes.length === 0 ? (
          <p className="text-muted-foreground text-sm">Todavía no hay rutas.</p>
        ) : (
          <ul className="grid gap-4" aria-label="Rutas">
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
