import { describe, expect, it } from "vitest";
import { parseInput, type SafeParser } from "./parse-input";

const parser = (outcome: ReturnType<SafeParser<{ name: string }>["safeParse"]>): SafeParser<{ name: string }> => ({
  safeParse: () => outcome,
});

describe("parseInput", () => {
  it("returns the parsed data on success", () => {
    const result = parseInput(parser({ success: true, data: { name: "x" } }), {});
    expect(result.ok && result.value).toEqual({ name: "x" });
  });

  it("maps issues to field codes keyed by dotted path, first issue per field wins", () => {
    const result = parseInput(
      parser({
        success: false,
        error: {
          issues: [
            { path: ["billingAddress", "postalCode"], message: "invalid_postal_code" },
            { path: ["name"], message: "required" },
            { path: ["name"], message: "too_short" },
            { path: [], message: "invalid_input" },
          ],
        },
      }),
      {},
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe("validation");
    expect(result.error.code).toBe("INVALID_INPUT");
    expect(result.error.details).toEqual({
      "billingAddress.postalCode": "invalid_postal_code",
      name: "required",
      _form: "invalid_input",
    });
  });
});
