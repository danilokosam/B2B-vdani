import { describe, expect, it } from "vitest";
import { formDataToObject, formValues } from "./form-data";

describe("formDataToObject", () => {
  it("builds nested objects from dotted field names", () => {
    const data = new FormData();
    data.set("businessName", "El Fogón");
    data.set("billingAddress.line", "Calle Mayor 1");
    data.set("billingAddress.city", "Madrid");
    expect(formDataToObject(data)).toEqual({
      businessName: "El Fogón",
      billingAddress: { line: "Calle Mayor 1", city: "Madrid" },
    });
  });

  it("ignores framework-internal fields and files", () => {
    const data = new FormData();
    data.set("$ACTION_ID_abc", "");
    data.set("upload", new Blob(["x"]));
    data.set("name", "x");
    expect(formDataToObject(data)).toEqual({ name: "x" });
  });

  it("collects repeated field names (checkbox groups) into an array", () => {
    const data = new FormData();
    data.append("deliveryWeekdays", "1");
    data.append("deliveryWeekdays", "3");
    data.append("deliveryWeekdays", "5");
    data.set("leadDays", "1");
    expect(formDataToObject(data)).toEqual({ deliveryWeekdays: ["1", "3", "5"], leadDays: "1" });
  });

  it("refuses prototype-polluting field names", () => {
    const data = new FormData();
    data.set("__proto__.polluted", "yes");
    data.set("constructor.prototype.polluted", "yes");
    formDataToObject(data);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("formValues", () => {
  it("returns flat string values without secrets, to refill a form after an error", () => {
    const data = new FormData();
    data.set("email", "ana@example.com");
    data.set("password", "secret");
    expect(formValues(data)).toEqual({ email: "ana@example.com" });
  });
});
