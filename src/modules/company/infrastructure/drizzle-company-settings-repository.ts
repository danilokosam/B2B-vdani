import { eq } from "drizzle-orm";
import type { Database } from "@/shared/infrastructure/db/client";
import { withPrivilegedTransaction, withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import { InfrastructureError } from "@/shared/kernel/errors";
import type { CompanySettingsData, CompanySettingsRepository } from "../application/ports";
import type { CompanySettings } from "../domain/company-settings";
import { companySettings } from "./persistence/company.schema";

const SETTINGS_ROW = 1;

export class DrizzleCompanySettingsRepository implements CompanySettingsRepository {
  constructor(private readonly db: Database) {}

  async get(actor: Actor): Promise<CompanySettings> {
    const [row] = await withUserContext(this.db, actor, (tx) => tx.select().from(companySettings).where(eq(companySettings.id, SETTINGS_ROW)));
    // The migration inserts the row; RLS hides it from users who may not read it.
    if (!row) throw new InfrastructureError("Company settings are not readable or missing");
    return {
      legalName: row.legalName,
      commercialName: row.commercialName,
      taxId: row.taxId,
      fiscalAddress: { line: row.fiscalAddressLine, postalCode: row.fiscalPostalCode, city: row.fiscalCity, province: row.fiscalProvince },
      phone: row.phone,
      email: row.email,
      logoStorageKey: row.logoStorageKey,
      mercantileRegistry: row.mercantileRegistry,
      sanitaryRegistryNumber: row.sanitaryRegistryNumber,
      deliveryNoteLegalText: row.deliveryNoteLegalText,
      priceDisplayMode: row.priceDisplayMode,
      defaultDeliveryNoteValued: row.defaultDeliveryNoteValued,
    };
  }

  /**
   * The office e-mail and the sender name for notifications. Privileged
   * (system operation): e-mails follow actions by anonymous visitors and
   * customers, who may not read the settings row. Only these two fields leave.
   */
  async notificationContact(): Promise<{ email: string | null; companyName: string | null }> {
    const [row] = await withPrivilegedTransaction(this.db, (tx) =>
      tx
        .select({ email: companySettings.email, commercialName: companySettings.commercialName, legalName: companySettings.legalName })
        .from(companySettings)
        .where(eq(companySettings.id, SETTINGS_ROW)),
    );
    return { email: row?.email ?? null, companyName: row?.commercialName ?? row?.legalName ?? null };
  }

  async save(actor: Actor, data: CompanySettingsData): Promise<void> {
    await withUserContext(this.db, actor, (tx) =>
      tx
        .update(companySettings)
        .set({
          legalName: data.legalName,
          commercialName: data.commercialName,
          taxId: data.taxId,
          fiscalAddressLine: data.fiscalAddress.line,
          fiscalPostalCode: data.fiscalAddress.postalCode,
          fiscalCity: data.fiscalAddress.city,
          fiscalProvince: data.fiscalAddress.province,
          phone: data.phone,
          email: data.email,
          mercantileRegistry: data.mercantileRegistry,
          sanitaryRegistryNumber: data.sanitaryRegistryNumber,
          deliveryNoteLegalText: data.deliveryNoteLegalText,
          priceDisplayMode: data.priceDisplayMode,
          defaultDeliveryNoteValued: data.defaultDeliveryNoteValued,
          updatedAt: new Date(),
        })
        .where(eq(companySettings.id, SETTINGS_ROW)),
    );
  }

  async setLogo(actor: Actor, storageKey: string | null): Promise<void> {
    await withUserContext(this.db, actor, (tx) =>
      tx.update(companySettings).set({ logoStorageKey: storageKey, updatedAt: new Date() }).where(eq(companySettings.id, SETTINGS_ROW)),
    );
  }
}
