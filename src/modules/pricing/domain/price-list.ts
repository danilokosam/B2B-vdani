import { businessRuleError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";

/** A named set of net prices per product format, assigned to customers. */
export interface PriceList {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
}

export interface PriceListDetail extends PriceList {
  readonly archivedAt: Date | null;
}

/** A list in use would leave customers without prices, so it cannot be archived. */
export function archivePriceList(
  list: PriceListDetail,
  context: { readonly assignedCustomers: number; readonly at: Date },
): Result<PriceListDetail, AppError> {
  if (list.archivedAt) return err(businessRuleError("PRICE_LIST_ALREADY_ARCHIVED", "Price list is already archived"));
  if (context.assignedCustomers > 0) {
    return err(
      businessRuleError("PRICE_LIST_IN_USE", "Price list is assigned to customers", {
        assignedCustomers: String(context.assignedCustomers),
      }),
    );
  }
  return ok({ ...list, archivedAt: context.at });
}

export function restorePriceList(list: PriceListDetail): Result<PriceListDetail, AppError> {
  if (!list.archivedAt) return err(businessRuleError("PRICE_LIST_NOT_ARCHIVED", "Price list is not archived"));
  return ok({ ...list, archivedAt: null });
}
