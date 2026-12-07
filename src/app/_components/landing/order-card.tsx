import { CalendarCheck, Mail, Truck } from "lucide-react";
import type { CSSProperties } from "react";

/** Illustrative lines: invented products and prices, labelled «Ejemplo» on the card. */
const LINES = [
  { product: "Chorizo artesano", format: "Paquete 1 kg", quantity: "× 6", amount: "57,00 €" },
  { product: "Arepas de maíz", format: "Paquete 10 uds", quantity: "× 12", amount: "50,40 €" },
  { product: "Morcilla", format: "Paquete 500 g", quantity: "× 8", amount: "39,20 €" },
  { product: "Chicharrón", format: "Bandeja 500 g", quantity: "× 4", amount: "35,80 €" },
] as const;

/** Same names as the app (ORDER_STATUS_LABELS); the card walks through them in a loop. */
const STATUSES = [
  { label: "Pendiente", className: "bg-warning/15 text-warning" },
  { label: "Confirmado", className: "bg-info/15 text-info" },
  { label: "En reparto", className: "bg-primary/15 text-primary" },
  { label: "Entregado", className: "bg-success/15 text-success" },
] as const;

const delay = (seconds: number): CSSProperties => ({ "--landing-delay": `${seconds}s` }) as CSSProperties;

/**
 * The hero's moving picture of the business idea: an order fills in, gets
 * confirmed, goes out on the van and is delivered (ADR-0032). Decorative:
 * hidden from assistive technology, since the page says all of it in text.
 * CSS only; with reduced motion it shows the first status and every line.
 */
export function LandingOrderCard() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md" data-testid="landing-order-card">
      <div className="landing-float bg-card text-card-foreground relative grid gap-4 rounded-2xl border p-5 shadow-2xl shadow-black/30" data-animated>
        <div className="flex items-start justify-between gap-3">
          <div className="grid gap-0.5">
            <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">Ejemplo de pedido</span>
            <span className="font-semibold">PED-2026-000128</span>
          </div>
          <span className="landing-status relative grid h-7 min-w-28 justify-items-end">
            {STATUSES.map((status, index) => (
              <span
                key={status.label}
                className={`landing-status-pill col-start-1 row-start-1 rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
                style={{ "--i": index } as CSSProperties}
                data-animated
              >
                {status.label}
              </span>
            ))}
          </span>
        </div>

        <ul className="grid gap-2 text-sm">
          {LINES.map((line, index) => (
            <li key={line.product} className="landing-line bg-muted/60 flex items-center justify-between gap-3 rounded-lg px-3 py-2" style={delay(0.4 + index * 0.35)} data-animated>
              <span className="min-w-0">
                <span className="block truncate font-medium">{line.product}</span>
                <span className="text-muted-foreground block text-xs">
                  {line.format} {line.quantity}
                </span>
              </span>
              <span className="shrink-0 tabular-nums">{line.amount}</span>
            </li>
          ))}
        </ul>

        <div className="landing-line flex items-center justify-between border-t pt-3 text-sm" style={delay(1.9)} data-animated>
          <span className="text-muted-foreground flex items-center gap-1.5">
            <CalendarCheck className="text-primary size-4" />
            Entrega el jueves
          </span>
          <span>
            <span className="text-muted-foreground text-xs">Total sin IVA </span>
            <span className="font-bold tabular-nums">182,40 €</span>
          </span>
        </div>

        {/* The road: the van crosses it while the order is out for delivery. */}
        <div className="relative h-9">
          <div className="bg-border absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full" />
          <div className="landing-road absolute top-1/2 left-0 h-0.5 -translate-y-1/2 rounded-full" data-animated />
          <span className="landing-truck bg-primary text-primary-foreground absolute top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full shadow-md" data-animated>
            <Truck className="size-4" />
          </span>
        </div>
      </div>

      <div className="landing-toast bg-popover text-popover-foreground absolute -bottom-5 -left-3 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs shadow-lg sm:-left-8" data-animated>
        <span className="bg-success/15 text-success grid size-7 place-items-center rounded-full">
          <Mail className="size-3.5" />
        </span>
        <span>
          <span className="block font-semibold">Correo enviado</span>
          <span className="text-muted-foreground">Tu pedido está confirmado</span>
        </span>
      </div>
    </div>
  );
}
