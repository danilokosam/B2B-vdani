import { describe, expect, it } from "vitest";
import { NOTIFICATION_KINDS } from "./notification";
import { formatEuros, formatLongDate, renderNotification } from "./templates";

const ctx = { appUrl: "https://portal.example", senderName: "La Montaña Paisa" };

describe("renderNotification", () => {
  it("writes the order received e-mail in Spanish with the order link and total", () => {
    const email = renderNotification(
      "ORDER_RECEIVED",
      { contactName: "Luz Marina", businessName: "El Fogón", orderId: "o-1", orderNumber: "PED-2026-000012", deliveryDate: "2026-12-10", total: "1234.50" },
      ctx,
    );
    expect(email.subject).toBe("Hemos recibido tu pedido PED-2026-000012");
    expect(email.text).toContain("Hola, Luz Marina:");
    expect(email.text).toContain("jueves, 10 de diciembre");
    expect(email.text).toContain("1.234,50 €");
    expect(email.text).toContain("https://portal.example/pedidos/o-1");
    expect(email.text).toContain("La Montaña Paisa");
    expect(email.html).toContain('href="https://portal.example/pedidos/o-1"');
  });

  it("links office e-mails to the administration pages", () => {
    const order = renderNotification("NEW_ORDER", { businessName: "El Fogón", orderId: "o-1", orderNumber: "PED-1", deliveryDate: "2026-12-10", total: "80.00" }, ctx);
    expect(order.subject).toBe("Nuevo pedido PED-1 de El Fogón");
    expect(order.text).toContain("https://portal.example/admin/pedidos/o-1");
    const request = renderNotification("NEW_REGISTRATION", { businessName: "Arepera", contactName: "Katherine", email: "k@x.example", city: "Torrejón", customerId: "c-9" }, ctx);
    expect(request.text).toContain("https://portal.example/admin/clientes/c-9");
  });

  it("includes the reason when the office rejects an account or cancels an order", () => {
    expect(renderNotification("ACCOUNT_REJECTED", { contactName: "Jairo", businessName: "Rincón", reason: "Fuera de zona" }, ctx).text).toContain("Fuera de zona");
    const cancelled = renderNotification("ORDER_CANCELLED", { contactName: "Ana", orderId: "o-2", orderNumber: "PED-2", deliveryDate: "2026-12-11", reason: "Cierre por obras" }, ctx);
    expect(cancelled.subject).toBe("Pedido PED-2 cancelado");
    expect(cancelled.text).toContain("Cierre por obras");
  });

  it("escapes customer-provided text in the HTML version", () => {
    const email = renderNotification("REGISTRATION_RECEIVED", { contactName: "<script>alert(1)</script>", businessName: "A & B" }, ctx);
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).toContain("A &amp; B");
  });

  it("renders every kind, even with missing data (retries of old entries)", () => {
    for (const kind of NOTIFICATION_KINDS) {
      const email = renderNotification(kind, {}, ctx);
      expect(email.subject.length).toBeGreaterThan(0);
      expect(email.text).not.toContain("undefined");
    }
  });
});

describe("formatting", () => {
  it("formats exact decimal strings as euros without floating point", () => {
    expect(formatEuros("0.05")).toBe("0,05 €");
    expect(formatEuros("1234567.89")).toBe("1.234.567,89 €");
    expect(formatEuros("-12.30")).toBe("-12,30 €");
    expect(formatEuros("bad")).toBe("");
  });

  it("formats ISO dates as a Spanish long date", () => {
    expect(formatLongDate("2026-12-08")).toBe("martes, 8 de diciembre");
    expect(formatLongDate("nope")).toBe("");
  });
});
