import { ArrowRight, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatEuros, formatPercentFromBasisPoints } from "@/shared/ui/lib/money-format";
import type { OrderHighlightsView } from "../../../application/statistics";

interface Highlight {
  readonly label: string;
  readonly value: string;
  readonly detail: ReactNode;
  readonly href: string;
}

/**
 * "+25 % frente a toda la semana pasada"; direction in words and icon, never
 * by colour alone. The running week is compared with a whole week, so the
 * text says so: early in the week a drop is expected, not bad news.
 */
function WeekChange({ basisPoints }: { readonly basisPoints: number | null }) {
  const partial = "Esta semana aún no ha terminado.";
  if (basisPoints === null) return <>La semana pasada no hubo pedidos con los que comparar.</>;
  if (basisPoints === 0) return <>Igual que toda la semana pasada. {partial}</>;
  const Icon = basisPoints > 0 ? TrendingUp : TrendingDown;
  return (
    <>
      <span className="inline-flex items-center gap-1">
        <Icon aria-hidden className="size-3.5" />
        {basisPoints > 0 ? "+" : "−"}
        {formatPercentFromBasisPoints(Math.abs(basisPoints))} frente a toda la semana pasada.
      </span>{" "}
      {partial}
    </>
  );
}

/** The three figures at the top of the admin home (ADR-0031 §1); each tile opens its screen. */
export function OrderHighlights({ view }: { readonly view: OrderHighlightsView }) {
  const highlights: readonly Highlight[] = [
    {
      label: "Pedidos por confirmar",
      value: String(view.pendingOrders),
      detail: view.pendingOrders === 0 ? "No hay ninguno esperando: todo confirmado." : "Pedidos de clientes que esperan tu confirmación.",
      href: "/admin/pedidos?status=PENDING",
    },
    {
      label: "Pedidos para entregar hoy",
      value: String(view.ordersToday),
      detail: "Pedidos con fecha de entrega hoy, sin contar los cancelados.",
      href: `/admin/pedidos?fecha=${view.today.toString()}`,
    },
    {
      label: "Importe pedido esta semana (sin IVA)",
      value: formatEuros(view.thisWeek),
      detail: <WeekChange basisPoints={view.changeBasisPoints} />,
      href: "/admin/estadisticas",
    },
  ];
  return (
    <section aria-labelledby="glance" className="grid gap-3">
      <div className="grid gap-0.5">
        <h2 id="glance" className="text-lg font-semibold">
          De un vistazo
        </h2>
        <p className="text-muted-foreground text-sm">
          Lo más urgente de hoy y cómo va la semana (pedidos con entrega de lunes a domingo, sin IVA). Pulsa una cifra para ver el detalle.
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-3">
        {highlights.map((item) => (
          <li key={item.label}>
            <Link
              href={item.href}
              className="bg-card hover:border-primary/45 focus-visible:ring-ring/50 group grid h-full gap-1 rounded-xl border p-4 shadow-xs transition-[border-color,box-shadow] outline-none hover:shadow-md focus-visible:ring-3"
            >
              <span className="text-muted-foreground flex items-center justify-between gap-2 text-sm">
                {item.label}
                <ArrowRight aria-hidden className="group-hover:text-primary size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </span>
              <span className="group-hover:text-primary text-2xl font-semibold tabular-nums transition-colors">{item.value}</span>
              <span className="text-muted-foreground text-xs">{item.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
