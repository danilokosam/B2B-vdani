import { beforeEach, describe, expect, it } from "vitest";
import type { Session } from "@/modules/identity";
import {
  makeGetCompanyLogo,
  makeGetCompanySettings,
  makeGetPriceDisplayMode,
  makeRemoveCompanyLogo,
  makeUpdateCompanySettings,
  makeUploadCompanyLogo,
} from "./company-settings";
import { FakeCompanySettingsRepository, FakeFileStorage } from "./testing/fakes";

const admin: Session = { userId: "00000000-0000-4000-8000-0000000000ad", email: "a@x.es", fullName: "A", role: "ADMIN", customer: null };
const customer = (status: "ACTIVE" | "PENDING_APPROVAL"): Session => ({
  userId: "00000000-0000-4000-8000-0000000000c1",
  email: "c@x.es",
  fullName: "C",
  role: "CUSTOMER",
  customer: { id: "00000000-0000-4000-8000-0000000000c2", status, businessName: "Asadero" },
});
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

const form = {
  legalName: " Embutidos Antioquia S.L. ",
  commercialName: "",
  taxId: "b-12345674",
  fiscalAddressLine: "Polígono Sur 4",
  fiscalPostalCode: "28914",
  fiscalCity: "Leganés",
  fiscalProvince: "Madrid",
  phone: "+34 910 000 000",
  email: "Pedidos@Antioquia.es",
  mercantileRegistry: "",
  sanitaryRegistryNumber: "10.012345/M",
  deliveryNoteLegalText: "Conservar entre 0 y 4 °C.",
  priceDisplayMode: "VAT_INCLUSIVE",
  defaultDeliveryNote: "VALUED",
};

let repo: FakeCompanySettingsRepository;
let storage: FakeFileStorage;
let ids = 0;
const newId = () => `id-${++ids}`;

beforeEach(() => {
  repo = new FakeCompanySettingsRepository();
  storage = new FakeFileStorage();
  ids = 0;
});

const code = (result: { ok: boolean; error?: { code: string } }) => (result.ok ? null : (result.error?.code ?? null));
const details = (result: { ok: boolean; error?: { details?: unknown } }) => (result.ok ? null : result.error?.details);

describe("company settings", () => {
  it("are read and saved by admins only, normalizing the data", async () => {
    expect(code(await makeGetCompanySettings({ repo })(customer("ACTIVE")))).toBe("ADMIN_ROLE_REQUIRED");
    expect(code(await makeUpdateCompanySettings({ repo })(customer("ACTIVE"), form))).toBe("ADMIN_ROLE_REQUIRED");
    expect((await makeUpdateCompanySettings({ repo })(admin, form)).ok).toBe(true);
    expect(repo.settings).toMatchObject({
      legalName: "Embutidos Antioquia S.L.",
      commercialName: null,
      taxId: "B12345674",
      email: "pedidos@antioquia.es",
      mercantileRegistry: null,
      priceDisplayMode: "VAT_INCLUSIVE",
      defaultDeliveryNoteValued: true,
    });
  });

  it("allow saving partial data, but validate what is filled in", async () => {
    expect((await makeUpdateCompanySettings({ repo })(admin, { priceDisplayMode: "NET_PLUS_VAT", defaultDeliveryNote: "NOT_VALUED" })).ok).toBe(true);
    const bad = await makeUpdateCompanySettings({ repo })(admin, {
      ...form,
      taxId: "B1234567X",
      fiscalPostalCode: "2891",
      email: "no",
      phone: "12",
      deliveryNoteLegalText: "x".repeat(1001),
      priceDisplayMode: "GROSS",
    });
    expect(details(bad)).toEqual({
      taxId: "invalid_tax_id",
      fiscalPostalCode: "invalid_postal_code",
      email: "invalid_email",
      phone: "invalid_phone",
      deliveryNoteLegalText: "too_long",
      priceDisplayMode: "invalid_option",
    });
  });

  it("keep the logo when the data is saved", async () => {
    await makeUploadCompanyLogo({ repo, storage, newId })(admin, PNG);
    await makeUpdateCompanySettings({ repo })(admin, form);
    expect(repo.settings.logoStorageKey).toBe("company/logo-id-1");
  });
});

describe("company logo", () => {
  it("is validated by signature and stored under a new key each time; old logos are kept", async () => {
    const upload = makeUploadCompanyLogo({ repo, storage, newId });
    expect(code(await upload(admin, Uint8Array.from([0x47, 0x49, 0x46])))).toBe("IMAGE_TYPE_NOT_ALLOWED");
    // Delivery-note PDFs embed PNG and JPEG only.
    const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(code(await upload(admin, webp))).toBe("LOGO_TYPE_NOT_ALLOWED");
    expect((await upload(admin, PNG)).ok).toBe(true);
    expect((await upload(admin, PNG)).ok).toBe(true);
    expect(repo.settings.logoStorageKey).toBe("company/logo-id-2");
    // Issued delivery notes may still reference the first logo.
    expect([...storage.objects.keys()]).toEqual(["company/logo-id-1", "company/logo-id-2"]);
    expect(code(await upload(customer("ACTIVE"), PNG))).toBe("ADMIN_ROLE_REQUIRED");
  });

  it("is served to admins and can be removed from the settings", async () => {
    expect(code(await makeGetCompanyLogo({ repo, storage })(admin))).toBe("LOGO_NOT_FOUND");
    await makeUploadCompanyLogo({ repo, storage, newId })(admin, PNG);
    const logo = await makeGetCompanyLogo({ repo, storage })(admin);
    expect(logo.ok && logo.value.contentType).toBe("image/png");
    expect(code(await makeGetCompanyLogo({ repo, storage })(customer("ACTIVE")))).toBe("ADMIN_ROLE_REQUIRED");
    await makeRemoveCompanyLogo({ repo })(admin);
    expect(repo.settings.logoStorageKey).toBeNull();
    expect(storage.objects.size).toBe(1);
  });
});

describe("price display mode", () => {
  it("is available to active customers and admins", async () => {
    repo.settings = { ...repo.settings, priceDisplayMode: "VAT_INCLUSIVE" };
    expect(await makeGetPriceDisplayMode({ repo })(customer("ACTIVE"))).toEqual({ ok: true, value: "VAT_INCLUSIVE" });
    expect((await makeGetPriceDisplayMode({ repo })(admin)).ok).toBe(true);
    expect(code(await makeGetPriceDisplayMode({ repo })(customer("PENDING_APPROVAL")))).toBe("CUSTOMER_NOT_ACTIVE");
  });
});
