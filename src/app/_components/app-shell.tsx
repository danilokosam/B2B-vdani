import { CircleHelp, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import type { Session } from "@/modules/identity";
import { cn } from "@/shared/ui/lib/utils";
import { AccountMenu } from "./account-menu";
import { BrandMark } from "./brand";
import { MobileNav, SideNav } from "./nav-links";
import { audienceOf } from "./navigation";
import { signOutAction } from "./sign-out-action";
import { ThemeToggle } from "./theme-toggle";

/** Same width and side margins for content and footer, growing with the screen. */
export const CONTAINER = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

/** The header bar, full width above the side menu. */
export const HEADER_BAR = "flex h-14 items-center gap-3 px-4 sm:px-6";

/** Leaves room for the side menu: a column of icons, then open from 1280 px. */
export const CONTENT_OFFSET = "lg:pl-16 xl:pl-60";

interface AppShellProps {
  readonly session: Session;
  readonly children: ReactNode;
}

/**
 * Private areas, laid out like the Supabase dashboard: a slim header with
 * only the brand, the theme, the cart for customers who can buy, and the
 * account; the
 * sections in a side menu (SideNav) from 1024 px, or behind «Menú» below.
 */
export function AppShell({ session, children }: AppShellProps) {
  const isAdmin = session.role === "ADMIN";
  const audience = audienceOf(session);
  const canShop = !isAdmin && session.customer?.status === "ACTIVE";
  // The ViewTransition must be the outermost element: React only animates
  // boundaries that are inserted or removed themselves, not ones nested in DOM.
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      <div className="flex flex-1 flex-col">
        {/* Same view-transition names as the skeleton: header and side menu stay still while pages change. */}
        <header className="bg-brand text-brand-foreground dark:border-border sticky top-0 z-30 shadow-sm dark:border-b" style={{ viewTransitionName: "site-header" }}>
          <div className={HEADER_BAR}>
            <MobileNav audience={audience} />
            <BrandMark href={isAdmin ? "/admin/inicio" : "/cuenta"} subtitle={isAdmin ? "Administración" : undefined} />
            <div className="ml-auto flex shrink-0 items-center gap-1">
              <ThemeToggle />
              {canShop ? (
                <Link
                  href="/carrito"
                  aria-label="Carrito"
                  className="text-brand-foreground focus-visible:ring-brand-accent grid size-10 place-items-center rounded-full outline-none hover:bg-white/10 focus-visible:ring-2"
                >
                  <ShoppingCart className="size-5" aria-hidden />
                </Link>
              ) : null}
              <AccountMenu
                name={session.customer?.businessName ?? session.fullName}
                email={session.email}
                role={isAdmin ? "Administración" : undefined}
                signOut={signOutAction}
              />
            </div>
          </div>
        </header>
        <SideNav audience={audience} />
        <div className={cn("flex flex-1 flex-col", CONTENT_OFFSET)}>
          <main className={cn(CONTAINER, "flex-1 py-6 sm:py-8")}>{children}</main>
          <footer className="text-muted-foreground border-t">
            <p className={cn(CONTAINER, "flex flex-wrap items-center justify-center gap-1 py-4 text-center text-xs")}>
              ¿Dudas en una pantalla? Pulsa <CircleHelp className="size-3.5" aria-label="el icono de ayuda" /> junto al título.
            </p>
          </footer>
        </div>
      </div>
    </ViewTransition>
  );
}
