import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/shared/ui/components/button";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/components/alert";
import { PageSkeleton } from "@/shared/ui/components/page-skeleton";
import { getContainer } from "@/server/container";
import { AppShell } from "../_components/app-shell";
import { requireCustomerPage } from "../_components/guards";

export const metadata: Metadata = { title: "Mi cuenta" };

export default function AccountPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AccountContent />
    </Suspense>
  );
}

async function AccountContent() {
  const session = await requireCustomerPage();
  const profile = await getContainer().customers.getMyProfile(session);
  const status = session.customer?.status;

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <h1 className="text-2xl font-semibold tracking-tight">{session.customer?.businessName}</h1>
        {status === "PENDING_APPROVAL" ? (
          <Alert>
            <AlertTitle>Tu solicitud está pendiente de aprobación</AlertTitle>
            <AlertDescription>
              Estamos revisando los datos de tu negocio. Cuando la aprobemos podrás ver el catálogo y hacer pedidos.
            </AlertDescription>
          </Alert>
        ) : null}
        {status === "ACTIVE" ? (
          <Alert>
            <AlertTitle>Tu cuenta está activa</AlertTitle>
            <AlertDescription>
              Ya puedes consultar el{" "}
              <Link href="/catalogo" className="underline underline-offset-4">
                catálogo con tus precios
              </Link>
              , hacer pedidos y ver{" "}
              <Link href="/pedidos" className="underline underline-offset-4">
                tus pedidos
              </Link>
              .
            </AlertDescription>
          </Alert>
        ) : null}
        {status === "REJECTED" ? (
          <Alert variant="destructive">
            <AlertTitle>Tu solicitud no ha sido aprobada</AlertTitle>
            <AlertDescription>
              {profile.ok && profile.value.rejectionReason ? `Motivo: ${profile.value.rejectionReason}. ` : null}
              Si crees que es un error, ponte en contacto con nosotros.
            </AlertDescription>
          </Alert>
        ) : null}
        {status === "DEACTIVATED" ? (
          <Alert variant="destructive">
            <AlertTitle>Tu cuenta está desactivada</AlertTitle>
            <AlertDescription>Ponte en contacto con nosotros para reactivarla.</AlertDescription>
          </Alert>
        ) : null}
        <Link href="/cuenta/perfil" className={buttonVariants({ variant: "outline", className: "justify-self-start" })}>
          Ver mis datos
        </Link>
      </div>
    </AppShell>
  );
}
