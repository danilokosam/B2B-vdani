import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { NavItem } from "./navigation";

/**
 * One card per section: icon, name and what it is for. The whole card is the
 * link, with an arrow that says so, because people tap the card, not the title.
 */
export function SectionCards({ items }: { readonly items: readonly NavItem[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map(({ href, label, icon: Icon, description }) => (
        <li key={href}>
          <Link
            href={href}
            className="bg-card hover:border-primary/45 focus-visible:ring-ring/50 group flex h-full items-center gap-4 rounded-xl border p-4 shadow-xs transition-[border-color,box-shadow] outline-none hover:shadow-md focus-visible:ring-3"
          >
            <span aria-hidden className="bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground grid size-11 shrink-0 place-items-center rounded-lg transition-colors">
              <Icon className="size-5" />
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="group-hover:text-primary font-semibold transition-colors">{label}</span>
              <span className="text-muted-foreground text-sm">{description}</span>
            </span>
            <ArrowRight className="text-muted-foreground group-hover:text-primary size-5 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
