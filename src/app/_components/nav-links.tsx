"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/shared/ui/lib/utils";
import { navFor, navGroupsFor, type NavAudience, type NavItem } from "./navigation";

/** The deepest menu entry that contains the current page ("/admin/pedidos/123" → Pedidos). */
function activeHref(items: readonly NavItem[], pathname: string): string | undefined {
  return items
    .filter((entry) => pathname === entry.href || pathname.startsWith(`${entry.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

function useNav(audience: NavAudience) {
  const pathname = usePathname();
  return { groups: navGroupsFor(audience), active: activeHref(navFor(audience), pathname) };
}

/**
 * Side menu from 1024 px, like the Supabase dashboard. Up to 1280 px it is a
 * column of icons that widens over the page while the pointer is on it (or
 * the keyboard is in it), showing names and group headings; from 1280 px it
 * stays open. Keyboard focus, not any focus, widens it: after a click the
 * link keeps focus and the menu would otherwise stay open over the page.
 */
export function SideNav({ audience }: { readonly audience: NavAudience }) {
  const { groups, active } = useNav(audience);
  // Shown only while the menu is wide.
  const reveal = "opacity-0 transition-opacity duration-150 group-hover/side:opacity-100 group-has-[:focus-visible]/side:opacity-100 xl:opacity-100";
  return (
    <nav
      aria-label="Principal"
      className="group/side bg-card fixed top-14 bottom-0 left-0 z-20 hidden w-16 flex-col overflow-x-hidden overflow-y-auto border-r py-3 transition-[width,box-shadow] duration-200 ease-out hover:w-60 hover:shadow-xl has-[:focus-visible]:w-60 has-[:focus-visible]:shadow-xl lg:flex xl:w-60 xl:hover:shadow-none xl:has-[:focus-visible]:shadow-none"
      style={{ viewTransitionName: "site-sidebar" }}
    >
      {groups.map((group, index) => (
        <div key={group.label} className={cn("grid gap-0.5 px-3", index > 0 && "mt-3 border-t pt-3")}>
          <p className={cn("text-muted-foreground px-2.5 pb-1 text-[11px] font-semibold tracking-wider whitespace-nowrap uppercase", reveal)}>{group.label}</p>
          <ul className="grid gap-0.5">
            {group.items.map(({ href, label, icon: Icon }) => {
              const current = href === active;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "focus-visible:ring-ring/50 flex h-10 items-center gap-3 rounded-md px-2.5 text-sm whitespace-nowrap outline-none transition-colors focus-visible:ring-3",
                      current ? "bg-primary/10 text-primary font-semibold" : "text-foreground/75 hover:bg-muted hover:text-foreground font-medium",
                    )}
                  >
                    <Icon className="size-5 shrink-0" aria-hidden />
                    <span className={reveal}>{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/**
 * Below 1024 px: a "Menú" button that opens a side panel listing every
 * section with what it is for, so the menu doubles as a guide.
 */
export function MobileNav({ audience }: { readonly audience: NavAudience }) {
  const { groups, active } = useNav(audience);
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label="Abrir menú"
        className="text-brand-foreground focus-visible:ring-brand-accent -ml-2 flex items-center gap-1.5 rounded-md px-2 py-2 text-sm font-medium outline-none hover:bg-white/10 focus-visible:ring-2 lg:hidden"
      >
        <Menu className="size-5" aria-hidden />
        <span className="hidden sm:inline">Menú</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/40 transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup className="bg-background fixed inset-y-0 left-0 z-50 flex w-[min(22rem,88vw)] flex-col shadow-xl transition-transform duration-200 outline-none data-[ending-style]:-translate-x-full data-[starting-style]:-translate-x-full">
          <div className="bg-brand text-brand-foreground flex h-14 items-center justify-between px-4">
            <Dialog.Title className="font-bold">Menú</Dialog.Title>
            <Dialog.Close aria-label="Cerrar menú" className="focus-visible:ring-brand-accent rounded-md p-1.5 outline-none hover:bg-white/10 focus-visible:ring-2">
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>
          <nav aria-label="Principal" className="flex-1 overflow-y-auto p-2">
            {groups.map((group, index) => (
              <div key={group.label} className={cn("grid gap-1", index > 0 && "mt-2 border-t pt-2")}>
                <p className="text-muted-foreground px-3 pt-1 text-[11px] font-semibold tracking-wider uppercase">{group.label}</p>
                <ul className="grid gap-1">
                  {group.items.map(({ href, label, icon: Icon, description }) => {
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
                            current ? "bg-primary/10 text-primary" : "hover:bg-muted",
                          )}
                        >
                          <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
                          <span className="grid gap-0.5">
                            <span className="font-semibold">{label}</span>
                            <span id={`nav-desc-${href}`} className="text-muted-foreground text-xs">
                              {description}
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
