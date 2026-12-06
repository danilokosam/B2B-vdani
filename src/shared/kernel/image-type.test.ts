import { describe, expect, it } from "vitest";
import { MAX_IMAGE_BYTES, validateImageBytes } from "./image-type";

const png = (size: number) => {
  const bytes = new Uint8Array(size);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return bytes;
};

describe("validateImageBytes", () => {
  it("accepts a small image of an allowed type", () => {
    expect(validateImageBytes(png(100))).toEqual({ ok: true, value: { contentType: "image/png" } });
  });

  it("rejects other types and images over 4 MB", () => {
    const gif = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
    expect(validateImageBytes(gif).ok ? null : "IMAGE_TYPE_NOT_ALLOWED").toBe("IMAGE_TYPE_NOT_ALLOWED");
    const big = validateImageBytes(png(MAX_IMAGE_BYTES + 1));
    expect(big.ok ? null : big.error.code).toBe("IMAGE_TOO_LARGE");
  });
});
