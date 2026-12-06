import { describe, expect, it } from "vitest";
import { ORDER_STATUSES } from "../../domain/order-status";
import { orderStatus } from "./orders.schema";

describe("orders schema", () => {
  it("declares exactly the domain's order statuses, in the same order", () => {
    expect(orderStatus.enumValues).toEqual([...ORDER_STATUSES]);
  });
});
