"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/shared/ui/lib/utils";
import { navFor, type NavAudience, type NavItem } from "./navigation";

/** The deepest menu entry that contains the current page ("/admin/pedidos/123" → Pedidos). */
function activeHref(items: readonly NavItem[], pathname: string): string | undefined {
  return items
    .filter((entry) => pathname === entry.href || pathname.startsWith(`${entry.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}


/** Main menu with icons; the current section is highlighted. Scrolls sideways on a phone. */
export function NavLinks({ audience }: { readonly audience: NavAudience }) {
  const pathname = usePathname();
  const items = navFor(audience);
  const active = activeHref(items, pathname);
  return (
    <div className="relative min-w-0">
      <nav aria-label="Principal" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
      <ul className="flex gap-1 pb-1">
        {items.map(({ href, label, icon: Icon }) => {
          const current = href === active;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                  "text-brand-foreground/80 hover:bg-white/10 hover:text-brand-foreground focus-visible:ring-brand-accent outline-none focus-visible:ring-2",
                  current && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      </nav>
      {/* On a phone the menu scrolls sideways: the fade shows there is more. */}
      <div aria-hidden className="from-brand pointer-events-none absolute inset-y-0 -right-4 w-10 bg-gradient-to-l to-transparent lg:hidden" />
    </div>
  );
}
