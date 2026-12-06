import { describe, expect, it } from "vitest";
import { parseSpanishTaxId } from "./tax-id";

const parsed = (input: string) => {
  const result = parseSpanishTaxId(input);
  if (!result.ok) throw new Error(`${input}: ${result.error.code}`);
  return result.value;
};

describe("parseSpanishTaxId", () => {
  it.each([
    ["12345678Z", "NIF"],
    ["00000000T", "NIF"],
    ["X1234567L", "NIE"],
    ["Y1234567X", "NIE"],
    ["Z1234567R", "NIE"],
    ["B12345674", "CIF"], // company (S.L.): numeric control digit
    ["A58818501", "CIF"],
    ["Q1234567D", "CIF"], // public body: letter control
    ["P1234567D", "CIF"],
    ["G12345674", "CIF"], // association: either form accepted
    ["G1234567D", "CIF"],
  ])("accepts %s as a valid %s", (input, kind) => {
    const taxId = parsed(input);
    expect(taxId.kind).toBe(kind);
    expect(taxId.value).toBe(input);
  });

  it("normalizes case, spaces, dots and hyphens", () => {
    expect(parsed(" b-12.345.674 ").value).toBe("B12345674");
    expect(parsed("12345678-z").value).toBe("12345678Z");
  });

  it.each([
    ["12345678A", "wrong NIF letter"],
    ["X1234567A", "wrong NIE letter"],
    ["B12345675", "wrong CIF digit"],
    ["B1234567D", "letter control where a digit is required"],
    ["Q12345674", "digit control where a letter is required"],
    ["I1234567D", "invalid CIF organization letter"],
    ["1234567Z", "too short"],
    ["", "empty"],
    ["ABCDEFGHI", "garbage"],
  ])("rejects %s (%s)", (input) => {
    const result = parseSpanishTaxId(input);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe("validation");
      expect(result.error.code).toBe("INVALID_TAX_ID");
    }
  });
});
