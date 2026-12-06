"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/shared/ui/lib/utils";
import { navFor, type NavAudience, type NavItem } from "./navigation";

/** The deepest menu entry that contains the current page ("/admin/pedidos/123" → Pedidos). */
function activeHref(items: readonly NavItem[], pathname: string): string | undefined {
  return items
    .filter((entry) => pathname === entry.href || pathname.startsWith(`${entry.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

function useNav(audience: NavAudience) {
  const pathname = usePathname();
  const items = navFor(audience);
  return { items, active: activeHref(items, pathname) };
}

/** Wide screens (≥ 1280 px): the whole menu in the header row, current section highlighted. */
export function DesktopNav({ audience }: { readonly audience: NavAudience }) {
  const { items, active } = useNav(audience);
  return (
    <nav aria-label="Principal" className="hidden min-w-0 flex-1 justify-center xl:flex">
      <ul className="flex items-center gap-0.5">
        {items.map(({ href, label, icon: Icon }) => {
          const current = href === active;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "focus-visible:ring-brand-accent flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2",
                  current
                    ? "bg-primary text-primary-foreground"
                    : "text-brand-foreground/80 hover:text-brand-foreground hover:bg-white/10",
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
  );
}

/**
 * Phones and tablets: a "Menú" button that opens a side panel listing every
 * section with what it is for, so the menu doubles as a guide.
 */
export function MobileNav({ audience }: { readonly audience: NavAudience }) {
  const { items, active } = useNav(audience);
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label="Abrir menú"
        className="text-brand-foreground focus-visible:ring-brand-accent -ml-2 flex items-center gap-1.5 rounded-md px-2 py-2 text-sm font-medium outline-none hover:bg-white/10 focus-visible:ring-2 xl:hidden"
      >
        <Menu className="size-5" aria-hidden />
        <span className="hidden sm:inline">Menú</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/40 transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup className="bg-background fixed inset-y-0 left-0 z-50 flex w-[min(22rem,88vw)] flex-col shadow-xl transition-transform duration-200 outline-none data-[ending-style]:-translate-x-full data-[starting-style]:-translate-x-full">
          <div className="bg-brand text-brand-foreground flex items-center justify-between px-4 py-3">
            <Dialog.Title className="font-bold">Menú</Dialog.Title>
            <Dialog.Close aria-label="Cerrar menú" className="focus-visible:ring-brand-accent rounded-md p-1.5 outline-none hover:bg-white/10 focus-visible:ring-2">
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>
          <nav aria-label="Principal" className="flex-1 overflow-y-auto p-2">
            <ul className="grid gap-1">
              {items.map(({ href, label, icon: Icon, description }) => {
                const current = href === active;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={() => setOpen(false)}
                      aria-current={current ? "page" : undefined}
                      // Name = the section; its explanation is read as a description.
                      aria-label={label}
                      aria-describedby={`nav-desc-${href}`}
                      className={cn(
                        "focus-visible:ring-ring/50 flex items-start gap-3 rounded-lg px-3 py-2.5 outline-none focus-visible:ring-3",
                        current ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                      )}
                    >
                      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
                      <span className="grid gap-0.5">
                        <span className="font-semibold">{label}</span>
                        <span id={`nav-desc-${href}`} className={cn("text-xs", current ? "text-primary-foreground/85" : "text-muted-foreground")}>
                          {description}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
