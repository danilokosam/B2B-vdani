import Link from "next/link";
import { Badge } from "@/shared/ui/components/badge";
import { CUSTOMER_STATUSES } from "../../domain/customer";
import { CUSTOMER_STATUS_VARIANTS } from "../customer-status-badge";
import { CUSTOMER_STATUS_EXPLANATIONS, CUSTOMER_STATUS_LABELS } from "../labels";

/**
 * What each customer status means, in plain words, above the list. Each
 * status links to the list filtered by it.
 */
export function CustomerStatusLegend() {
  return (
    <section aria-labelledby="status-legend" data-tour="status-legend" className="bg-muted/40 grid gap-3 rounded-xl border p-3 sm:p-4">
      <div className="grid gap-0.5">
        <h2 id="status-legend" className="font-semibold">
          Qué significa cada estado
        </h2>
        <p className="text-muted-foreground text-sm">Cada cliente está siempre en uno de estos cuatro estados. Pulsa uno para ver solo esos clientes.</p>
      </div>
      {/* Compact on phones so the list is not pushed far down; cards from tablets up. */}
      <dl className="grid gap-2.5 sm:grid-cols-2 sm:gap-3 xl:grid-cols-4">
        {CUSTOMER_STATUSES.map((status) => (
          <div key={status} className="grid content-start gap-1 sm:bg-card sm:gap-1.5 sm:rounded-lg sm:border sm:p-3">
            <dt>
              <Link href={`/admin/clientes?status=${status}`} className="w-fit rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <Badge variant={CUSTOMER_STATUS_VARIANTS[status]}>{CUSTOMER_STATUS_LABELS[status]}</Badge>
              </Link>
            </dt>
            <dd className="text-muted-foreground text-xs sm:text-sm">{CUSTOMER_STATUS_EXPLANATIONS[status]}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
