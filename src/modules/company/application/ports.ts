import type { Actor } from "@/shared/kernel/actor";
import type { CompanySettings } from "../domain/company-settings";

/** Company data editable in the settings form (the logo has its own flow). */
export type CompanySettingsData = Omit<CompanySettings, "logoStorageKey">;

export interface CompanySettingsRepository {
  get(actor: Actor): Promise<CompanySettings>;
  save(actor: Actor, data: CompanySettingsData): Promise<void>;
  setLogo(actor: Actor, storageKey: string | null): Promise<void>;
}

/** Private object storage (same adapter as product images). */
export interface FileStorage {
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<{ bytes: Uint8Array; contentType: string } | null>;
}

export type IdGenerator = () => string;
