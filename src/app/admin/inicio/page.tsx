import { ArrowRight, ClipboardList, FileText, PackageCheck, Truck, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { OrderHighlights } from "@/modules/orders/presentation/admin/statistics/order-highlights";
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

interface DailyStep {
  readonly title: string;
  readonly detail: string;
  readonly href: string;
  readonly icon: LucideIcon;
}

/** The working day, step by step; each step opens the screen (and filter) where it is done. */
const DAILY_STEPS: readonly DailyStep[] = [
  { title: "Confirma los pedidos", detail: "Revisa los pedidos nuevos de tus clientes y confírmalos.", href: "/admin/pedidos?status=PENDING", icon: ClipboardList },
  { title: "Prepara la mercancía", detail: "Mira cuánto hay que preparar de cada producto.", href: "/admin/preparacion", icon: PackageCheck },
  { title: "Organiza el reparto", detail: "Agrupa la salida por rutas y saca la hoja de reparto.", href: "/admin/reparto", icon: Truck },
  { title: "Entrega con albarán", detail: "Haz el albarán de cada pedido al entregarlo.", href: "/admin/pedidos?status=IN_DELIVERY", icon: FileText },
];

/**
 * The four steps as numbered cards joined by a line: a column on phones, a
 * 2 × 2 grid on tablets and one row from 1280 px. The whole card is the link.
 */
function DailySteps() {
  return (
    <section aria-labelledby="day" className="grid gap-3">
      <div className="grid gap-0.5">
        <h2 id="day" className="text-lg font-semibold">
          Tu día a día, paso a paso
        </h2>
        <p className="text-muted-foreground text-sm">Sigue este orden cada día. Pulsa un paso para ir a su pantalla.</p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {DAILY_STEPS.map(({ title, detail, href, icon: Icon }, index) => (
          <li key={title} className="relative">
            {/* Line to the next step: down on phones, across on one row. */}
            {index < DAILY_STEPS.length - 1 ? (
              <span aria-hidden className="bg-border absolute top-full left-9 h-3 w-px sm:hidden xl:top-9 xl:left-full xl:block xl:h-px xl:w-3" />
            ) : null}
            <Link
              href={href}
              className="bg-card hover:border-primary/45 focus-visible:ring-ring/50 group flex h-full flex-col gap-3 rounded-xl border p-4 shadow-xs transition-[border-color,box-shadow] outline-none hover:shadow-md focus-visible:ring-3"
            >
              <span className="flex items-center gap-3">
                <span aria-hidden className="bg-primary text-primary-foreground grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold">
                  {index + 1}
                </span>
                <Icon aria-hidden className="text-primary size-5" />
                <span className="sr-only">Paso {index + 1}:</span>
                <span className="group-hover:text-primary font-semibold transition-colors">{title}</span>
              </span>
              <span className="text-muted-foreground flex-1 text-sm">{detail}</span>
              <span aria-hidden className="text-primary flex items-center gap-1 text-sm font-medium">
                Ir ahora
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function AdminHomePage() {
  return (
    <Suspense fallback={<PageSkeleton variant="cards" />}>
      <AdminHomeContent />
    </Suspense>
  );
}

async function AdminHomeContent() {
  const session = await requireAdminPage();
  const container = getContainer();
  // Independent reads in parallel (ADR-0028).
  const [failed, highlights] = await Promise.all([container.notifications.countFailed(session), container.orders.getHighlights(session)]);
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
        {highlights.ok ? <OrderHighlights view={highlights.value} /> : null}
        <DailySteps />
        <section aria-labelledby="sections" className="grid gap-3">
          <div className="grid gap-0.5">
            <h2 id="sections" className="text-lg font-semibold">
              Todas las secciones
            </h2>
            <p className="text-muted-foreground text-sm">También las tienes siempre en el menú.</p>
          </div>
          <SectionCards items={ADMIN_NAV.slice(1)} />
        </section>
      </div>
    </AppShell>
  );
}
