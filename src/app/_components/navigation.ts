import {
  ChartColumn,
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

/** Sections under a short heading in the side menu. */
export interface NavGroup {
  readonly label: string;
  readonly items: readonly NavItem[];
}

/**
 * Grouped by how often they are used: the working day first (orders come in,
 * get prepared, go out on routes), then the catalogue and customers, then
 * the rarely visited settings.
 */
const ADMIN_GROUPS: readonly NavGroup[] = [
  {
    label: "Día a día",
    items: [item("/admin/inicio", House), item("/admin/pedidos", ClipboardList), item("/admin/preparacion", PackageCheck), item("/admin/reparto", Truck, "Reparto")],
  },
  {
    label: "Gestión",
    items: [item("/admin/clientes", Users), item("/admin/productos", Package), item("/admin/tarifas", Tags), item("/admin/rutas", Route, "Rutas"), item("/admin/estadisticas", ChartColumn)],
  },
  { label: "Sistema", items: [item("/admin/correos", Mail), item("/admin/ajustes", Settings)] },
];

export const ADMIN_NAV: readonly NavItem[] = ADMIN_GROUPS.flatMap((group) => group.items);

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
export function navGroupsFor({ role, customerStatus }: NavAudience): readonly NavGroup[] {
  if (role === "ADMIN") return ADMIN_GROUPS;
  if (customerStatus !== "ACTIVE") return [{ label: "Mi negocio", items: [CUSTOMER_HOME, CUSTOMER_PROFILE] }];
  return [
    { label: "Compras", items: [CUSTOMER_HOME, ...CUSTOMER_SHOPPING] },
    { label: "Mi negocio", items: [CUSTOMER_PROFILE] },
  ];
}

export const navFor = (audience: NavAudience): readonly NavItem[] => navGroupsFor(audience).flatMap((group) => group.items);
