import { requireActiveCustomer, type Session } from "@/modules/identity";
import { businessRuleError, notFoundError, type AppError } from "@/shared/kernel/errors";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { addToCartQuantity, MAX_CART_LINES } from "../domain/cart";
import { priceCart, type OrderableFormat, type PricedCart } from "../domain/order";
import { cartLineInputSchema } from "./inputs";
import type { CartRepository, OrderableFormatSource, OrderingPriceSource } from "./ports";
import { fieldError } from "./shared";

export interface CartView {
  readonly version: number;
  readonly priced: PricedCart;
}

interface CartDeps {
  readonly carts: CartRepository;
  readonly formats: OrderableFormatSource;
  readonly prices: OrderingPriceSource;
}

type CartActor = { readonly userId: string; readonly customerId: string };

/** Prices the stored cart with the customer's current prices; nothing is cached. */
export async function loadPricedCart(deps: CartDeps, actor: CartActor): Promise<CartView> {
  const cart = await deps.carts.find(actor, actor.customerId);
  const ids = cart.lines.map((line) => line.formatId);
  const [formats, prices] = ids.length > 0
    ? await Promise.all([deps.formats.findOrderableFormats(actor, ids), deps.prices.netPricesForCurrentCustomer(actor, ids)])
    : [new Map(), new Map()];
  return { version: cart.version, priced: priceCart(cart.lines, formats, prices) };
}

export function makeGetCart(deps: CartDeps) {
  return async (session: Session | null): Promise<Result<CartView, AppError>> => {
    const actor = requireActiveCustomer(session);
    if (!actor.ok) return actor;
    return ok(await loadPricedCart(deps, actor.value));
  };
}

const notOrderable = () => err(businessRuleError("FORMAT_NOT_ORDERABLE", "This product format cannot be ordered"));

/** A format the customer can order right now: visible, available and priced in their list. */
async function orderableFormat(deps: CartDeps, actor: CartActor, formatId: string): Promise<OrderableFormat | null> {
  const [formats, prices] = await Promise.all([
    deps.formats.findOrderableFormats(actor, [formatId]),
    deps.prices.netPricesForCurrentCustomer(actor, [formatId]),
  ]);
  const format = formats.get(formatId);
  return format && format.orderable && prices.has(formatId) ? format : null;
}

function makeSetLine(deps: CartDeps, mode: "add" | "replace") {
  return async (session: Session | null, input: unknown): Promise<Result<{ quantityMilli: number }, AppError>> => {
    const actor = requireActiveCustomer(session);
    if (!actor.ok) return actor;
    const parsed = parseInput(cartLineInputSchema, input);
    if (!parsed.ok) return parsed;
    const { formatId, quantity } = parsed.value;

    const cart = await deps.carts.find(actor.value, actor.value.customerId);
    const existing = cart.lines.find((line) => line.formatId === formatId);
    if (mode === "replace" && !existing) return err(notFoundError("CART_LINE_NOT_FOUND", "This product is not in the cart"));
    if (mode === "add" && !existing && cart.lines.length >= MAX_CART_LINES) {
      return err(businessRuleError("CART_FULL", `A cart holds at most ${MAX_CART_LINES} lines`));
    }

    const format = await orderableFormat(deps, actor.value, formatId);
    if (!format) return notOrderable();
    const total = addToCartQuantity({
      rule: { unit: format.unit, decimals: format.decimals, minimumMilli: format.minimumMilli, stepMilli: format.stepMilli },
      existingMilli: mode === "add" ? (existing?.quantityMilli ?? null) : null,
      add: quantity,
    });
    if (!total.ok) return fieldError("quantity", total.error);

    await deps.carts.saveLines(actor.value, actor.value.customerId, [{ formatId, quantityMilli: total.value.milli }]);
    return ok({ quantityMilli: total.value.milli });
  };
}

/** Adds to the line's quantity (or creates the line). */
export const makeAddToCart = (deps: CartDeps) => makeSetLine(deps, "add");
/** Sets the quantity of a line already in the cart. */
export const makeUpdateCartLine = (deps: CartDeps) => makeSetLine(deps, "replace");

export function makeRemoveCartLine(deps: { readonly carts: CartRepository }) {
  return async (session: Session | null, formatId: string): Promise<Result<void, AppError>> => {
    const actor = requireActiveCustomer(session);
    if (!actor.ok) return actor;
    await deps.carts.removeLine(actor.value, actor.value.customerId, formatId);
    return ok(undefined);
  };
}
