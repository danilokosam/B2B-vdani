import { describe, expect, it } from "vitest";
import { EMPTY_COMPANY_SETTINGS, issuingIdentity, type CompanySettings } from "./company-settings";

const complete: CompanySettings = {
  ...EMPTY_COMPANY_SETTINGS,
  legalName: "Embutidos Antioquia S.L.",
  commercialName: "Antioquia",
  taxId: "B12345674",
  fiscalAddress: { line: "Polígono Sur 4", postalCode: "28914", city: "Leganés", province: "Madrid" },
  sanitaryRegistryNumber: "10.012345/M",
  deliveryNoteLegalText: "Conservar entre 0 y 4 °C.",
};

describe("company settings", () => {
  it("start empty, showing net prices and non-valued delivery notes by default", () => {
    expect(EMPTY_COMPANY_SETTINGS).toMatchObject({ legalName: null, taxId: null, priceDisplayMode: "NET_PLUS_VAT", defaultDeliveryNoteValued: false });
  });

  it("give the identity printed on delivery notes when the required data is complete", () => {
    const identity = issuingIdentity(complete);
    expect(identity.ok && identity.value).toMatchObject({
      legalName: "Embutidos Antioquia S.L.",
      taxId: "B12345674",
      fiscalAddress: { line: "Polígono Sur 4", postalCode: "28914", city: "Leganés", province: "Madrid" },
      sanitaryRegistryNumber: "10.012345/M",
      mercantileRegistry: null,
      legalText: "Conservar entre 0 y 4 °C.",
    });
  });

  it("list every missing required field (legal name, tax id, fiscal address)", () => {
    const identity = issuingIdentity({ ...complete, legalName: null, fiscalAddress: { ...complete.fiscalAddress, postalCode: null, city: "" } });
    expect(identity.ok ? null : [identity.error.code, identity.error.details?.missing]).toEqual([
      "COMPANY_DATA_INCOMPLETE",
      "legalName,fiscalPostalCode,fiscalCity",
    ]);
    expect(issuingIdentity(EMPTY_COMPANY_SETTINGS).ok).toBe(false);
  });
});
