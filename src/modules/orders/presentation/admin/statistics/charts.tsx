import type { ReactNode } from "react";
import type { LocalDate } from "@/shared/kernel/local-date";
import type { Money } from "@/shared/kernel/money";
import { cn } from "@/shared/ui/lib/utils";
import { formatEuros } from "@/shared/ui/lib/money-format";
import type { WeekTotal } from "../../../domain/statistics";
import { formatShortDate } from "../../labels";
import { barPercent, weekLabelStep } from "./bar-scale";

export const ordersLabel = (count: number): string => (count === 1 ? "1 pedido" : `${count} pedidos`);

const maxOf = (values: readonly bigint[]): bigint => values.reduce((max, value) => (value > max ? value : max), 0n);

/** Tooltips near the edges open inwards so they never leave the chart. */
function tooltipSide(index: number, count: number): string {
  if (index < count / 3) return "left-0";
  if (index >= (count * 2) / 3) return "right-0";
  return "left-1/2 -translate-x-1/2";
}

/** "7 dic" without the weekday: week labels are always Mondays. */
const dayMonth = (week: WeekTotal) => formatShortDate(week.weekStart).replace(/^\S+,?\s/, "");

/**
 * Amount per week as columns (ADR-0031). One series; the only legend says
 * which bar is the running week, drawn lighter and dashed (and named in
 * words) because its figure can still grow. Hovering a week shows its
 * figures; the same figures are in the table for keyboards, screen readers
 * and print.
 */
export function WeeklyChart({ weeks, currentWeek }: { readonly weeks: readonly WeekTotal[]; readonly currentWeek: LocalDate }) {
  const max = maxOf(weeks.map((week) => week.net.cents));
  const step = weekLabelStep(weeks.length);
  const best = weeks.find((week) => week.net.cents === max && max > 0n);
  const isCurrent = (week: WeekTotal) => week.weekStart.equals(currentWeek);
  const summary = best
    ? `Importe pedido por semana. La semana más alta fue la del ${formatShortDate(best.weekStart)}, con ${formatEuros(best.net)}.`
    : "Importe pedido por semana: no hay pedidos en este periodo.";
  return (
    <div className="grid gap-3">
      {best ? (
        <p className="text-sm">
          Semana más alta: <span className="font-medium">la del {formatShortDate(best.weekStart)}</span>, con{" "}
          <span className="font-medium tabular-nums">{formatEuros(best.net)}</span> ({ordersLabel(best.orderCount)}).
        </p>
      ) : null}
      <figure role="img" aria-label={summary} className="grid gap-1 pt-2">
        <ol className="border-border flex h-48 items-end gap-0.5 border-b sm:h-56" aria-hidden>
          {weeks.map((week, index) => (
            <li key={week.weekStart.toString()} className="group relative flex h-full min-w-0 flex-1 items-end justify-center">
              {/* Thin marks: a capped width keeps a short period from turning into blocks. */}
              <span
                className={cn(
                  "w-full max-w-12 rounded-t-[4px] transition-colors",
                  isCurrent(week) ? "bg-primary/35 border-primary border-2 border-b-0 border-dashed" : "bg-primary group-hover:bg-primary/75",
                )}
                style={{ height: `${barPercent(week.net.cents, max)}%` }}
              />
              <span
                className={`bg-popover text-popover-foreground pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md border px-2 py-1 text-xs whitespace-nowrap shadow-md group-hover:block ${tooltipSide(index, weeks.length)}`}
              >
                <span className="block font-medium">
                  Semana del {formatShortDate(week.weekStart)}
                  {isCurrent(week) ? " (en curso)" : ""}
                </span>
                {formatEuros(week.net)} sin IVA · {ordersLabel(week.orderCount)}
              </span>
            </li>
          ))}
        </ol>
        <ol className="text-muted-foreground flex gap-0.5 text-xs" aria-hidden>
          {weeks.map((week, index) => (
            <li key={week.weekStart.toString()} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">
              {index % step === 0 ? dayMonth(week) : ""}
            </li>
          ))}
        </ol>
      </figure>
      <ul className="text-muted-foreground flex flex-wrap gap-x-5 gap-y-1 text-xs">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="bg-primary size-3 rounded-sm" />
          Semanas ya cerradas
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="bg-primary/35 border-primary size-3 rounded-sm border-2 border-dashed" />
          Semana actual: aún no ha terminado, su cifra puede crecer
        </li>
        <li>Las fechas de abajo son el lunes de cada semana.</li>
      </ul>
      <details className="text-sm">
        <summary className="text-muted-foreground hover:text-foreground w-fit cursor-pointer">Ver las cifras de cada semana en una tabla</summary>
        <table className="mt-2 w-full text-left">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 font-medium">Semana (de lunes a domingo)</th>
              <th className="py-1 text-right font-medium">Importe sin IVA</th>
              <th className="py-1 text-right font-medium">Pedidos</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {weeks.map((week) => (
              <tr key={week.weekStart.toString()}>
                <td className="py-1">
                  {formatShortDate(week.weekStart)} – {formatShortDate(week.weekStart.addDays(6))}
                  {isCurrent(week) ? <span className="text-muted-foreground"> (en curso)</span> : null}
                </td>
                <td className="py-1 text-right tabular-nums">{formatEuros(week.net)}</td>
                <td className="py-1 text-right tabular-nums">{week.orderCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

export interface RankingItem {
  readonly key: string;
  readonly label: ReactNode;
  /** Secondary line: quantity, orders, last date… */
  readonly detail: string;
  readonly value: Money;
}

/** A ranking as horizontal bars; every value is also written next to its name. */
export function RankingBars({ items, label, firstItemTour }: { readonly items: readonly RankingItem[]; readonly label: string; readonly firstItemTour?: string }) {
  const max = maxOf(items.map((item) => item.value.cents));
  return (
    <ol className="grid gap-3" aria-label={label}>
      {items.map((item, index) => (
        <li key={item.key} className="grid gap-1" data-tour={index === 0 ? firstItemTour : undefined}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <span className="text-muted-foreground mr-1 tabular-nums">{index + 1}.</span>
              {item.label}
            </span>
            <span className="shrink-0 font-medium tabular-nums">{formatEuros(item.value)}</span>
          </div>
          <div className="bg-muted h-2 overflow-hidden rounded-full" aria-hidden>
            <div className="bg-primary h-full rounded-full" style={{ width: `${barPercent(item.value.cents, max)}%` }} />
          </div>
          <p className="text-muted-foreground text-xs">{item.detail}</p>
        </li>
      ))}
    </ol>
  );
}

/** A headline figure: a number needs no chart. */
export function StatTile({ label, value, detail }: { readonly label: string; readonly value: string; readonly detail?: ReactNode }) {
  return (
    <div className="grid content-start gap-1">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      {detail ? <p className="text-muted-foreground text-xs">{detail}</p> : null}
    </div>
  );
}
