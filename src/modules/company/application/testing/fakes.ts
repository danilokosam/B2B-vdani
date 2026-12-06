import type { Actor } from "@/shared/kernel/actor";
import { EMPTY_COMPANY_SETTINGS, type CompanySettings } from "../../domain/company-settings";
import type { CompanySettingsData, CompanySettingsRepository, FileStorage } from "../ports";

export class FakeCompanySettingsRepository implements CompanySettingsRepository {
  settings: CompanySettings = EMPTY_COMPANY_SETTINGS;
  async get(): Promise<CompanySettings> {
    return this.settings;
  }
  async save(_actor: Actor, data: CompanySettingsData): Promise<void> {
    this.settings = { ...data, logoStorageKey: this.settings.logoStorageKey };
  }
  async setLogo(_actor: Actor, storageKey: string | null): Promise<void> {
    this.settings = { ...this.settings, logoStorageKey: storageKey };
  }
}

export class FakeFileStorage implements FileStorage {
  readonly objects = new Map<string, { bytes: Uint8Array; contentType: string }>();
  async put(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
    this.objects.set(key, { bytes, contentType });
  }
  async get(key: string): Promise<{ bytes: Uint8Array; contentType: string } | null> {
    return this.objects.get(key) ?? null;
  }
}
