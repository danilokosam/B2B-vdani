import { CircleHelp } from "lucide-react";
import { ViewTransition, type ReactNode } from "react";
import type { Session } from "@/modules/identity";
import { cn } from "@/shared/ui/lib/utils";
import { AccountMenu } from "./account-menu";
import { BrandMark } from "./brand";
import { DesktopNav, MobileNav } from "./nav-links";
import { audienceOf } from "./navigation";
import { signOutAction } from "./sign-out-action";

/** Same width and side margins for header, content and footer, growing with the screen. */
export const CONTAINER = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

interface AppShellProps {
  readonly session: Session;
  readonly children: ReactNode;
}

/**
 * Private areas: one header row with the brand, the menu and the account.
 * From 1280 px the whole menu fits in the row; below, it opens from a
 * "Menú" button as a side panel that also explains each section.
 */
export function AppShell({ session, children }: AppShellProps) {
  const isAdmin = session.role === "ADMIN";
  const audience = audienceOf(session);
  // The ViewTransition must be the outermost element: React only animates
  // boundaries that are inserted or removed themselves, not ones nested in DOM.
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      <div className="flex flex-1 flex-col">
        {/* Same view-transition name as the skeleton header: it stays still while pages change. */}
        <header className="bg-brand text-brand-foreground sticky top-0 z-30 shadow-sm" style={{ viewTransitionName: "site-header" }}>
          <div className={cn(CONTAINER, "flex h-16 items-center gap-3 xl:gap-6")}>
            <MobileNav audience={audience} />
            <BrandMark href={isAdmin ? "/admin/inicio" : "/cuenta"} subtitle={isAdmin ? "Administración" : undefined} />
            <DesktopNav audience={audience} />
            <div className="ml-auto shrink-0 xl:ml-0">
              <AccountMenu
                name={session.customer?.businessName ?? session.fullName}
                email={session.email}
                role={isAdmin ? "Administración" : undefined}
                signOut={signOutAction}
              />
            </div>
          </div>
        </header>
        <main className={cn(CONTAINER, "flex-1 py-6 sm:py-8")}>{children}</main>
        <footer className="text-muted-foreground border-t">
          <p className={cn(CONTAINER, "flex flex-wrap items-center justify-center gap-1 py-4 text-center text-xs")}>
            ¿Dudas en una pantalla? Pulsa <CircleHelp className="size-3.5" aria-label="el icono de ayuda" /> junto al título.
          </p>
        </footer>
      </div>
    </ViewTransition>
  );
}
