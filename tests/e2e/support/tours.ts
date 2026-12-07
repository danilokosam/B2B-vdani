import { PAGE_TOURS } from "../../../src/app/_components/page-tours";
import { tourStorageKey } from "../../../src/shared/ui/lib/tour";

/**
 * Browser storage with every guided tour already seen, except the given tour
 * ids. Tours start on a first visit and would cover the pages a journey
 * uses, so journeys start with them seen (ADR-0029).
 */
export function toursSeen(baseURL: string, except: readonly string[] = []) {
  return {
    cookies: [],
    origins: [
      {
        origin: new URL(baseURL).origin,
        localStorage: Object.values(PAGE_TOURS)
          .filter((tour) => !except.includes(tour.id))
          .map((tour) => ({ name: tourStorageKey(tour), value: "seen" })),
      },
    ],
  };
}
