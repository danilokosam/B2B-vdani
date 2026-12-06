import Link from "next/link";
import type { ReactNode } from "react";
import type { Session } from "@/modules/identity";
import { Button } from "@/shared/ui/components/button";
import { signOutAction } from "./sign-out-action";

interface AppShellProps {
  readonly session: Session;
  readonly nav: readonly { readonly href: string; readonly label: string }[];
  readonly children: ReactNode;
}

/** Header with navigation and sign-out for the private areas. */
export function AppShell({ session, nav, children }: AppShellProps) {
  const who = session.customer?.businessName ?? session.fullName;
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/" className="font-semibold">
              Portal mayorista
            </Link>
            <nav aria-label="Principal" className="flex gap-3 text-sm">
              {nav.map((item) => (
                <Link key={item.href} href={item.href} className="underline-offset-4 hover:underline">
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground hidden sm:inline">{who}</span>
            <form action={signOutAction}>
              <Button type="submit" variant="outline" size="sm">
                Cerrar sesión
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}

export const CUSTOMER_NAV = [
  { href: "/cuenta", label: "Mi cuenta" },
  { href: "/cuenta/perfil", label: "Mi perfil" },
] as const;

export const ADMIN_NAV = [{ href: "/admin/clientes", label: "Clientes" }] as const;
