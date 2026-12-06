import { describe, expect, it } from "vitest";
import type { Session } from "@/modules/identity";
import { makeListPriceLists } from "./list-price-lists";
import { FakePriceListRepository } from "./testing/fakes";

const LIST_ID = "00000000-0000-4000-8000-0000000011a1";
const priceLists = new FakePriceListRepository();
priceLists.lists.set(LIST_ID, { id: LIST_ID, name: "Tarifa general", description: null, archivedAt: null });
priceLists.lists.set("archived", { id: "archived", name: "Antigua", description: null, archivedAt: new Date() });
const listPriceLists = makeListPriceLists({ priceLists });

const session = (role: Session["role"]): Session => ({
  userId: "00000000-0000-4000-8000-000000000001",
  email: "x@example.com",
  fullName: "X",
  role,
  customer: role === "CUSTOMER" ? { id: "00000000-0000-4000-8000-0000000000c1", status: "ACTIVE", businessName: "X" } : null,
});

describe("listPriceLists", () => {
  it("returns the non-archived price lists to admins", async () => {
    const result = await listPriceLists(session("ADMIN"));
    expect(result.ok && result.value.map((l) => l.name)).toEqual(["Tarifa general"]);
  });

  it("is forbidden to customers", async () => {
    const result = await listPriceLists(session("CUSTOMER"));
    expect(!result.ok && result.error.kind).toBe("forbidden");
  });
});
