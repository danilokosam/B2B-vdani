import { describe, expect, it } from "vitest";
import type { Session } from "@/modules/identity";
import { makeListPriceLists } from "./list-price-lists";

const lists = [{ id: "00000000-0000-4000-8000-0000000011a1", name: "Tarifa general", description: null }];
const listPriceLists = makeListPriceLists({ priceLists: { list: async () => lists, exists: async () => true } });

const session = (role: Session["role"]): Session => ({
  userId: "00000000-0000-4000-8000-000000000001",
  email: "x@example.com",
  fullName: "X",
  role,
  customer: role === "CUSTOMER" ? { id: "00000000-0000-4000-8000-0000000000c1", status: "ACTIVE", businessName: "X" } : null,
});

describe("listPriceLists", () => {
  it("returns price lists to admins", async () => {
    const result = await listPriceLists(session("ADMIN"));
    expect(result.ok && result.value).toEqual(lists);
  });

  it("is forbidden to customers", async () => {
    const result = await listPriceLists(session("CUSTOMER"));
    expect(!result.ok && result.error.kind).toBe("forbidden");
  });
});
