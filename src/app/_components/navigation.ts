import {
  ClipboardList,
  House,
  Mail,
  Package,
  PackageCheck,
  ReceiptText,
  Route,
  Settings,
  ShoppingCart,
  Store,
  Tags,
  Truck,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Session } from "@/modules/identity";
import { PAGE_HELP, type HelpRoute } from "./page-help";

export interface NavItem {
  readonly href: HelpRoute;
  readonly label: string;
  readonly icon: LucideIcon;
  /** What the section is for: shown on the home cards. */
  readonly description: string;
}

const item = (href: HelpRoute, icon: LucideIcon, label: string = PAGE_HELP[href].name): NavItem => ({
  href,
  label,
  icon,
  description: PAGE_HELP[href].summary,
});

/** In the order of a working day: orders come in, get prepared, go out on routes. */
export const ADMIN_NAV: readonly NavItem[] = [
  item("/admin/inicio", House),
  item("/admin/pedidos", ClipboardList),
  item("/admin/preparacion", PackageCheck),
  item("/admin/reparto", Truck, "Reparto"),
  item("/admin/clientes", Users),
  item("/admin/productos", Package),
  item("/admin/tarifas", Tags),
  item("/admin/rutas", Route, "Rutas"),
  item("/admin/correos", Mail),
  item("/admin/ajustes", Settings),
];

const CUSTOMER_HOME = item("/cuenta", House);
export const CUSTOMER_PROFILE = item("/cuenta/perfil", UserRound);
export const CUSTOMER_SHOPPING: readonly NavItem[] = [
  item("/catalogo", Store),
  item("/carrito", ShoppingCart),
  item("/pedidos", ReceiptText),
];

/** Who is browsing, as far as the menu cares. Plain data: it is passed to the browser. */
export interface NavAudience {
  readonly role: Session["role"];
  readonly customerStatus: NonNullable<Session["customer"]>["status"] | null;
}

export const audienceOf = (session: Session): NavAudience => ({ role: session.role, customerStatus: session.customer?.status ?? null });

/** Navigation follows the session: shopping appears only for active customers. */
export function navFor({ role, customerStatus }: NavAudience): readonly NavItem[] {
  if (role === "ADMIN") return ADMIN_NAV;
  const shopping = customerStatus === "ACTIVE" ? CUSTOMER_SHOPPING : [];
  return [CUSTOMER_HOME, ...shopping, CUSTOMER_PROFILE];
}
