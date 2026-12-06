import "server-only";
import type { Session } from "@/modules/identity";
import { getContainer } from "@/server/container";
import type { PriceDisplay } from "@/shared/ui/components/unit-price";

/** The company's price display preference; net prices if it cannot be read. */
export async function getPriceDisplay(session: Session): Promise<PriceDisplay> {
  const result = await getContainer().company.getPriceDisplayMode(session);
  return result.ok ? result.value : "NET_PLUS_VAT";
}
