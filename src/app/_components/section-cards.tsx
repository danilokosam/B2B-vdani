import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { NavItem } from "./navigation";

/** One card per section: icon, name and what it is for. Used on the home screens. */
export function SectionCards({ items }: { readonly items: readonly NavItem[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(({ href, label, icon: Icon, description }) => (
        <li key={href}>
          <Link
            href={href}
            className="bg-card hover:border-primary/50 focus-visible:ring-ring/50 group flex h-full items-start gap-3 rounded-xl border p-4 shadow-xs transition-colors outline-none focus-visible:ring-3"
          >
            <span aria-hidden className="bg-accent text-accent-foreground grid size-10 shrink-0 place-items-center rounded-lg">
              <Icon className="size-5" />
            </span>
            <span className="grid gap-1">
              <span className="flex items-center gap-1 font-semibold">
                {label}
                <ArrowRight className="text-primary size-4 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
              </span>
              <span className="text-muted-foreground text-sm">{description}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
