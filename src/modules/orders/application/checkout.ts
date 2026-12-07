import { requireActiveCustomer, type Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import { businessRuleError, forbiddenError, validationError, type AppError } from "@/shared/kernel/errors";
import { LocalDate, zonedNow } from "@/shared/kernel/local-date";
import type { Money } from "@/shared/kernel/money";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { availableDeliveryDates, checkDeliveryDate } from "../domain/delivery-date-policy";
import { checkMinimumOrder } from "../domain/order";
import { loadPricedCart, type CartView } from "./cart";
import { placeOrderSchema } from "./inputs";
import type {
  CartRepository,
  DeliverySettingsRepository,
  OrderableFormatSource,
  OrderingCustomerSource,
  OrderingPriceSource,
  OrderItemSnapshot,
  OrderNotifier,
  OrderRepository,
} from "./ports";

export interface CheckoutView {
  readonly cart: CartView;
  readonly deliveryDates: readonly LocalDate[];
  readonly minimumOrder: Money;
  readonly minimumReached: boolean;
}

interface CheckoutDeps {
  readonly carts: CartRepository;
  readonly formats: OrderableFormatSource;
  readonly prices: OrderingPriceSource;
  readonly settings: DeliverySettingsRepository;
  readonly clock: Clock;
  /** Business time zone (`BUSINESS_TIMEZONE`). */
  readonly timeZone: string;
}

export function makeGetCheckout(deps: CheckoutDeps) {
  return async (session: Session | null): Promise<Result<CheckoutView, AppError>> => {
    const actor = requireActiveCustomer(session);
    if (!actor.ok) return actor;
    const now = zonedNow(deps.clock.now(), deps.timeZone);
    const [cart, settings, blackouts] = await Promise.all([
      loadPricedCart(deps, actor.value),
      deps.settings.get(actor.value),
      deps.settings.listBlackoutDates(actor.value, now.date),
    ]);
    return ok({
      cart,
      deliveryDates: availableDeliveryDates(settings.schedule, now, blackouts.map((b) => b.date)),
      minimumOrder: settings.minimumOrder,
      minimumReached: checkMinimumOrder(cart.priced.totals.taxBase, settings.minimumOrder).ok,
    });
  };
}

const dateNotAvailable = () =>
  err(validationError("DELIVERY_DATE_NOT_AVAILABLE", "This delivery date is not available", { field: "deliveryDate" }));

/**
 * Places the customer's cart as an order. Everything is recomputed here:
 * prices from the customer's list, line nets and VAT (ADR-0007), the
 * delivery date against the configured rules (ADR-0013) and the minimum.
 * Nothing priced by the browser is used.
 */
export function makePlaceOrder(
  deps: CheckoutDeps & { readonly customers: OrderingCustomerSource; readonly orders: OrderRepository; readonly notifier: OrderNotifier },
) {
  return async (session: Session | null, input: unknown): Promise<Result<{ orderId: string; orderNumber: string }, AppError>> => {
    const actor = requireActiveCustomer(session);
    if (!actor.ok) return actor;
    const parsed = parseInput(placeOrderSchema, input);
    if (!parsed.ok) return parsed;

    const placedAt = deps.clock.now();
    const now = zonedNow(placedAt, deps.timeZone);
    const [cart, settings, blackouts, customer] = await Promise.all([
      loadPricedCart(deps, actor.value),
      deps.settings.get(actor.value),
      deps.settings.listBlackoutDates(actor.value, now.date),
      deps.customers.findForOrdering(actor.value, actor.value.customerId),
    ]);
    if (!customer) return err(forbiddenError("CUSTOMER_NOT_ACTIVE", "Customer account is not active"));
    if (cart.priced.lines.length === 0) return err(businessRuleError("CART_EMPTY", "The cart is empty"));
    if (cart.priced.hasProblems) return err(businessRuleError("CART_HAS_INVALID_LINES", "Some cart lines cannot be ordered"));

    const requested = LocalDate.parse(parsed.value.deliveryDate);
    if (!requested.ok) return dateNotAvailable();
    const date = checkDeliveryDate(settings.schedule, now, blackouts.map((b) => b.date), requested.value);
    if (!date.ok) return date;
    const minimum = checkMinimumOrder(cart.priced.totals.taxBase, settings.minimumOrder);
    if (!minimum.ok) return minimum;

    const items = cart.priced.lines.flatMap((line): OrderItemSnapshot[] =>
      line.format && line.unitPrice && line.lineNet
        ? [
            {
              productId: line.format.productId,
              formatId: line.formatId,
              productName: line.format.productName,
              sku: line.format.sku,
              formatName: line.format.formatName,
              unit: line.format.unit,
              decimals: line.format.decimals,
              nominalWeightMilli: line.format.nominalWeightMilli,
              quantityMilli: line.quantity.milli,
              unitPrice: line.unitPrice,
              vatRateBp: line.format.vatRateBp,
              lineNet: line.lineNet,
            },
          ]
        : [],
    );
    const { totals } = cart.priced;
    const placed = await deps.orders.place(actor.value, {
      customerId: customer.id,
      placedByUserId: actor.value.userId,
      cartVersion: parsed.value.cartVersion,
      numberYear: now.date.year,
      requestedDeliveryDate: date.value,
      priceListId: customer.priceListId,
      customerBusinessName: customer.businessName,
      customerTaxId: customer.taxId,
      deliveryAddress: customer.deliveryAddress,
      notes: parsed.value.notes,
      taxBase: totals.taxBase,
      vatTotal: totals.vatTotal,
      total: totals.total,
      placedAt,
      items,
    });
    if (placed.ok) {
      await deps.notifier.orderPlaced(actor.value, {
        orderId: placed.value.orderId,
        orderNumber: placed.value.orderNumber,
        customerId: customer.id,
        businessName: customer.businessName,
        deliveryDate: date.value.toString(),
        total: totals.total.toDecimalString(),
      });
    }
    return placed;
  };
}
