import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getContainer } from "@/server/container";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/components/alert";
import { PageHeader } from "@/shared/ui/components/page-header";
import { PageSkeleton } from "../../_components/page-skeleton";
import { AppShell } from "../../_components/app-shell";
import { requireAdminPage } from "../../_components/guards";
import { ADMIN_NAV } from "../../_components/navigation";
import { helpFor } from "../../_components/page-help";
import { SectionCards } from "../../_components/section-cards";

export const metadata: Metadata = { title: "Inicio" };

/** The working day, step by step, linking to the screen for each step. */
const DAILY_STEPS = [
  { label: "Revisa los pedidos nuevos y confírmalos", href: "/admin/pedidos" },
  { label: "Mira cuánto hay que preparar de cada producto", href: "/admin/preparacion" },
  { label: "Organiza la salida por rutas", href: "/admin/reparto" },
  { label: "Haz el albarán de cada pedido al entregarlo", href: "/admin/pedidos" },
] as const;

export default function AdminHomePage() {
  return (
    <Suspense fallback={<PageSkeleton variant="cards" />}>
      <AdminHomeContent />
    </Suspense>
  );
}

async function AdminHomeContent() {
  const session = await requireAdminPage();
  const failed = await getContainer().notifications.countFailed(session);
  const failedEmails = failed.ok ? failed.value : 0;
  return (
    <AppShell session={session}>
      <div className="grid gap-8">
        <PageHeader title={`Hola, ${session.fullName.split(" ")[0]}`} {...helpFor("/admin/inicio")} />
        {failedEmails > 0 ? (
          <Alert variant="warning">
            <AlertTitle>{failedEmails === 1 ? "Un correo no se pudo enviar" : `${failedEmails} correos no se pudieron enviar`}</AlertTitle>
            <AlertDescription>
              <Link href="/admin/correos?status=FAILED" className="underline underline-offset-4">
                Revisa los correos fallidos y reinténtalos
              </Link>
            </AlertDescription>
          </Alert>
        ) : null}
        <section aria-labelledby="day" className="bg-card grid gap-3 rounded-xl border p-4 sm:p-5">
          <h2 id="day" className="font-semibold">
            Tu día a día, paso a paso
          </h2>
          <ol className="grid gap-2 sm:grid-cols-4">
            {DAILY_STEPS.map((step, index) => (
              <li key={step.label} className="flex items-start gap-2 text-sm">
                <span aria-hidden className="bg-primary text-primary-foreground grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold">
                  {index + 1}
                </span>
                <Link href={step.href} className="hover:text-primary underline-offset-4 hover:underline">
                  {step.label}
                </Link>
              </li>
            ))}
          </ol>
        </section>
        <section aria-labelledby="sections" className="grid gap-3">
          <h2 id="sections" className="font-semibold">
            Secciones
          </h2>
          <SectionCards items={ADMIN_NAV.slice(1)} />
        </section>
      </div>
    </AppShell>
  );
}
