import Link from "next/link";
import type { ReactNode } from "react";
import type { Session } from "@/modules/identity";
import { Button } from "@/shared/ui/components/button";
import { signOutAction } from "./sign-out-action";

interface AppShellProps {
  readonly session: Session;
  readonly children: ReactNode;
}

type NavItem = { readonly href: string; readonly label: string };

const ADMIN_NAV: readonly NavItem[] = [
  { href: "/admin/pedidos", label: "Pedidos" },
  { href: "/admin/preparacion", label: "Preparación" },
  { href: "/admin/reparto", label: "Reparto" },
  { href: "/admin/clientes", label: "Clientes" },
  { href: "/admin/productos", label: "Productos" },
  { href: "/admin/tarifas", label: "Tarifas" },
  { href: "/admin/rutas", label: "Rutas" },
  { href: "/admin/ajustes", label: "Ajustes" },
];

/** Navigation follows the session: the catalog link appears only for active customers. */
function navFor(session: Session): readonly NavItem[] {
  if (session.role === "ADMIN") return ADMIN_NAV;
  const items: NavItem[] = [{ href: "/cuenta", label: "Mi cuenta" }];
  if (session.customer?.status === "ACTIVE") {
    items.push({ href: "/catalogo", label: "Catálogo" }, { href: "/carrito", label: "Carrito" }, { href: "/pedidos", label: "Mis pedidos" });
  }
  items.push({ href: "/cuenta/perfil", label: "Mi perfil" });
  return items;
}

/** Header with navigation and sign-out for the private areas. */
export function AppShell({ session, children }: AppShellProps) {
  const nav = navFor(session);
  const who = session.customer?.businessName ?? session.fullName;
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/" className="font-semibold">
              Portal mayorista
            </Link>
            <nav aria-label="Principal" className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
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

