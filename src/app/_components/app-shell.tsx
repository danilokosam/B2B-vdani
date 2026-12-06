import { CircleHelp, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import type { Session } from "@/modules/identity";
import { Button } from "@/shared/ui/components/button";
import { BrandMark } from "./brand";
import { NavLinks } from "./nav-links";
import { audienceOf } from "./navigation";
import { signOutAction } from "./sign-out-action";

interface AppShellProps {
  readonly session: Session;
  readonly children: ReactNode;
}

/** Header with the brand, the main menu and sign-out for the private areas. */
export function AppShell({ session, children }: AppShellProps) {
  const who = session.customer?.businessName ?? session.fullName;
  const home = session.role === "ADMIN" ? "/admin/inicio" : "/cuenta";
  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-brand text-brand-foreground">
        <div className="mx-auto grid w-full max-w-6xl gap-2 px-4 pt-3 pb-2">
          <div className="flex items-center justify-between gap-3">
            <BrandMark href={home} subtitle={session.role === "ADMIN" ? "Administración" : undefined} />
            <div className="flex min-w-0 items-center gap-3 text-sm">
              <span className="text-brand-foreground/75 hidden truncate sm:inline" title="Sesión iniciada como">
                {who}
              </span>
              <form action={signOutAction}>
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  className="border-brand-foreground/30 text-brand-foreground hover:bg-brand-foreground/10 hover:text-brand-foreground bg-transparent"
                >
                  <LogOut aria-hidden />
                  Cerrar sesión
                </Button>
              </form>
            </div>
          </div>
          <NavLinks audience={audienceOf(session)} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">{children}</main>
      <footer className="text-muted-foreground border-t py-4 text-center text-xs">
        <p className="inline-flex items-center gap-1">
          ¿Dudas en una pantalla? Pulsa <CircleHelp className="size-3.5" aria-label="el icono de ayuda" /> junto al título.
        </p>
      </footer>
    </div>
  );
}
