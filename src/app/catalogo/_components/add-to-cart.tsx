import type { CatalogFormatView } from "@/modules/catalog";
import { UNIT_SHORT } from "@/modules/catalog/presentation/labels";
import { AddToCartForm } from "@/modules/orders/presentation/customer/add-to-cart-form";
import { formatQuantity } from "@/shared/ui/lib/money-format";
import { addToCartAction } from "../../carrito/actions";

/** Joins the catalog (formats) and ordering (cart) at the route level, keeping both modules independent. */
export function renderAddToCart(format: CatalogFormatView) {
  return (
    <AddToCartForm
      action={addToCartAction}
      formatId={format.id}
      formatName={format.name}
      defaultQuantity={formatQuantity(format.minimum)}
      unitShort={UNIT_SHORT[format.unit]}
    />
  );
}
