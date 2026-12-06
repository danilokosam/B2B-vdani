"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { ORDERS_MESSAGES } from "@/modules/orders/presentation/labels";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, success, type FormState } from "@/shared/ui/lib/form-state";

/*
 * Cart and checkout actions. Only ids and quantities travel from the browser;
 * every price and total is recalculated by the use cases.
 */
export async function addToCartAction(_state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().orders.addToCart(await getSession(), formDataToObject(formData));
  if (!result.ok) return failure(result.error, ORDERS_MESSAGES, formValues(formData));
  refresh();
  return success("Añadido al carrito.");
}

export async function updateCartLineAction(_state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().orders.updateCartLine(await getSession(), formDataToObject(formData));
  if (!result.ok) return failure(result.error, ORDERS_MESSAGES, formValues(formData));
  refresh();
  return success("Cantidad actualizada.");
}

export async function removeCartLineAction(formatId: string): Promise<FormState> {
  const result = await getContainer().orders.removeCartLine(await getSession(), formatId);
  if (!result.ok) return failure(result.error, ORDERS_MESSAGES);
  refresh();
  return success("Producto quitado.");
}

export async function placeOrderAction(_state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().orders.placeOrder(await getSession(), formDataToObject(formData));
  if (!result.ok) {
    // A changed cart must be re-read before confirming again.
    if (result.error.code === "CART_CHANGED") refresh();
    return failure(result.error, ORDERS_MESSAGES, formValues(formData));
  }
  redirect(`/pedidos/${result.value.orderId}?nuevo=1`);
}
