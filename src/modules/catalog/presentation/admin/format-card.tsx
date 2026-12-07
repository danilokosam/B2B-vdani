import { Box, ChevronDown, Droplet, Hash, Package, Pencil, Weight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/ui/lib/utils";
import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import type { ProductFormat } from "../../domain/product-format";
import { UNIT_LABELS } from "../labels";
import { formatSummary } from "./format-summary";

const UNIT_ICONS: Readonly<Record<MeasurementUnit, LucideIcon>> = {
  UNIT: Hash,
  PACKAGE: Package,
  BOX: Box,
  KILOGRAM: Weight,
  LITER: Droplet,
};

function Status({ format }: { readonly format: ProductFormat }) {
  if (format.archivedAt) return <Badge variant="outline">Archivado</Badge>;
  return format.isAvailable ? <Badge variant="success">Disponible</Badge> : <Badge variant="warning">No disponible</Badge>;
}

/**
 * One sales format: what it is and how it is ordered at a glance, with a
 * visible «Editar» that opens its form underneath. A <details> keeps it
 * working without JavaScript and announces "expanded/collapsed".
 */
export function FormatCard({ format, children }: { readonly format: ProductFormat; readonly children: ReactNode }) {
  const Icon = UNIT_ICONS[format.unit];
  const summary = formatSummary(format);
  return (
    <li data-testid="format-item" className={cn("bg-card rounded-lg border", format.archivedAt && "bg-muted/40")}>
      <details className="group">
        <summary className="hover:bg-muted/40 focus-visible:ring-ring/50 flex cursor-pointer list-none items-start gap-3 rounded-lg p-4 outline-none focus-visible:ring-3 group-open:rounded-b-none [&::-webkit-details-marker]:hidden">
          <span className="bg-primary/10 text-primary grid size-10 shrink-0 place-items-center rounded-lg">
            <Icon className="size-5" aria-hidden />
          </span>
          <span className="grid min-w-0 flex-1 gap-1.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-medium">{format.name}</span>
              <span className="text-muted-foreground text-sm">{UNIT_LABELS[format.unit]}</span>
              <Status format={format} />
            </span>
            <span className="flex flex-wrap gap-1.5">
              {[summary.minimum, summary.step, summary.weight].filter((fact) => fact !== null).map((fact) => (
                <span key={fact} className="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs">
                  {fact}
                </span>
              ))}
            </span>
          </span>
          <span className="text-primary group-hover:bg-primary/5 inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm font-medium">
            <Pencil className="size-3.5" aria-hidden />
            <span className="group-open:hidden">Editar</span>
            <span className="hidden group-open:inline">Cerrar</span>
            <ChevronDown className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
          </span>
        </summary>
        <div className="grid gap-4 border-t p-4">{children}</div>
      </details>
    </li>
  );
}
