import { describe, expect, it } from "vitest";
import { ADMIN_NAV, navFor, navGroupsFor, type NavAudience } from "./navigation";

const admin: NavAudience = { role: "ADMIN", customerStatus: null };
const customer = (customerStatus: NavAudience["customerStatus"]): NavAudience => ({ role: "CUSTOMER", customerStatus });
const hrefs = (audience: NavAudience) => navGroupsFor(audience).map((group) => [group.label, group.items.map((item) => item.href)]);

describe("navGroupsFor", () => {
  it("groups the admin sections by when they are used, keeping the working-day order", () => {
    expect(hrefs(admin)).toEqual([
      ["Día a día", ["/admin/inicio", "/admin/pedidos", "/admin/preparacion", "/admin/reparto"]],
      ["Gestión", ["/admin/clientes", "/admin/productos", "/admin/tarifas", "/admin/rutas", "/admin/estadisticas"]],
      ["Sistema", ["/admin/correos", "/admin/ajustes"]],
    ]);
    expect(navFor(admin)).toEqual(ADMIN_NAV);
  });

  it("shows shopping only to active customers", () => {
    expect(hrefs(customer("ACTIVE"))).toEqual([
      ["Compras", ["/cuenta", "/catalogo", "/carrito", "/pedidos"]],
      ["Mi negocio", ["/cuenta/perfil"]],
    ]);
    for (const status of ["PENDING_APPROVAL", "REJECTED", "DEACTIVATED"] as const) {
      expect(hrefs(customer(status))).toEqual([["Mi negocio", ["/cuenta", "/cuenta/perfil"]]]);
    }
  });

  it("flattens to the same entries as navFor", () => {
    for (const audience of [admin, customer("ACTIVE"), customer("PENDING_APPROVAL")]) {
      expect(navGroupsFor(audience).flatMap((group) => group.items)).toEqual(navFor(audience));
    }
  });
});
