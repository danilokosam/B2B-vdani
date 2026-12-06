import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/shared/ui/components/button";
import { PublicShell } from "../../_components/public-shell";

export const metadata: Metadata = { title: "Solicitud enviada" };

export default function RegistrationSentPage() {
  return (
    <PublicShell route="/registro/enviada" title="Solicitud enviada">
      <p>
        Hemos recibido tu solicitud. Un administrador la revisará y, una vez aprobada, podrás acceder al catálogo y
        hacer pedidos. Mientras tanto puedes entrar para consultar el estado de tu solicitud.
      </p>
      <Link href="/acceso" className={buttonVariants({ className: "justify-self-start" })}>
        Ir al acceso
      </Link>
    </PublicShell>
  );
}
