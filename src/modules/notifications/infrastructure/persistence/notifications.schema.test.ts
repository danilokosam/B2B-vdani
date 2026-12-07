import { describe, expect, it } from "vitest";
import { NOTIFICATION_KINDS, NOTIFICATION_STATUSES } from "../../domain/notification";
import { notificationKind, notificationStatus } from "./notifications.schema";

describe("notifications schema", () => {
  it("declares exactly the domain's kinds and statuses", () => {
    expect(notificationKind.enumValues).toEqual([...NOTIFICATION_KINDS]);
    expect(notificationStatus.enumValues).toEqual([...NOTIFICATION_STATUSES]);
  });
});
