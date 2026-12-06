import { describe, expect, it } from "vitest";
import { DELIVERY_NOTE_STATUSES } from "../../domain/delivery-note";
import { deliveryNoteStatus } from "./delivery.schema";

describe("delivery schema", () => {
  it("declares exactly the domain's delivery note statuses", () => {
    expect(deliveryNoteStatus.enumValues).toEqual([...DELIVERY_NOTE_STATUSES]);
  });
});
