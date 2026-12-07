import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { UNIT_SHORT } from "@/modules/catalog/presentation/labels";
import { CartLineForm } from "@/modules/orders/presentation/customer/cart-line-form";
import { CheckoutForm } from "@/modules/orders/presentation/customer/checkout-form";
import { formatLongDate, LINE_PROBLEM_LABELS } from "@/modules/orders/presentation/labels";
import { TotalsSummary } from "@/modules/orders/presentation/totals-summary";
import { grossUnitPrice } from "@/modules/pricing";
import { getContainer } from "@/server/container";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/components/alert";
import { buttonVariants } from "@/shared/ui/components/button";
import { PageSkeleton } from "../_components/page-skeleton";
import { Separator } from "@/shared/ui/components/separator";
import { UnitPrice } from "@/shared/ui/components/unit-price";
import { formatEuros, formatQuantity } from "@/shared/ui/lib/money-format";
import { AppShell } from "../_components/app-shell";
import { requireActiveCustomerPage } from "../_components/guards";
import { getPriceDisplay } from "../_components/price-display";
import { placeOrderAction, removeCartLineAction, updateCartLineAction } from "./actions";
import { PageHeader, SectionHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../_components/page-help";

export const metadata: Metadata = { title: "Carrito" };

export default function CartPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <CartContent />
    </Suspense>
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

async function CartContent() {
  const session = await requireActiveCustomerPage();
  const [result, priceDisplay] = await Promise.all([getContainer().orders.getCheckout(session), getPriceDisplay(session)]);
  if (!result.ok) throw new Error(result.error.code);
  const { cart, deliveryDates, minimumOrder, minimumReached } = result.value;
  const { lines, totals, hasProblems } = cart.priced;

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <PageHeader title="Carrito" {...helpFor("/carrito")} />
        {lines.length === 0 ? (
          <div className="grid justify-items-start gap-3 rounded-lg border border-dashed p-6">
            <p className="text-muted-foreground text-sm">Tu carrito está vacío.</p>
            <Link href="/catalogo" className={buttonVariants()}>
              Ir al catálogo
            </Link>
          </div>
        ) : (
          <>
            <ul className="divide-y rounded-lg border" aria-label="Productos del carrito" data-tour="cart-lines">
              {lines.map((line) => {
                const label = line.format ? `${line.format.productName} · ${line.format.formatName}` : "Producto retirado del catálogo";
                const unit = line.format ? UNIT_SHORT[line.format.unit] : "";
                return (
                  <li key={line.formatId} className="grid gap-2 p-3 sm:grid-cols-[1fr_auto]" data-testid="cart-line">
                    <div className="grid gap-1">
                      <p className="font-medium">{label}</p>
                      {line.format && line.unitPrice ? (
                        <div className="text-sm">
                          <UnitPrice
                            net={line.unitPrice}
                            gross={grossUnitPrice(line.unitPrice, line.format.vatRateBp)}
                            vatRateBp={line.format.vatRateBp}
                            unit={unit}
                            display={priceDisplay}
                          />
                          <p className="text-muted-foreground text-xs">Ref. {line.format.sku}</p>
                        </div>
                      ) : null}
                      {line.problem ? (
                        <p role="alert" className="text-destructive text-xs">
                          {LINE_PROBLEM_LABELS[line.problem]}
                        </p>
                      ) : null}
                      <CartLineForm
                        updateAction={updateCartLineAction}
                        removeAction={removeCartLineAction.bind(null, line.formatId)}
                        formatId={line.formatId}
                        label={label}
                        quantity={formatQuantity(line.quantity.toDecimalString())}
                        unitShort={unit}
                        editable={line.format !== null && line.problem !== "NOT_IN_CATALOG" && line.problem !== "NOT_AVAILABLE" && line.problem !== "NOT_PRICED"}
                      />
                    </div>
                    <p className="font-semibold sm:text-right" data-testid="line-net">
                      {line.lineNet ? formatEuros(line.lineNet) : "—"}
                    </p>
                  </li>
                );
              })}
            </ul>
            <div data-tour="totals">
              <TotalsSummary taxBase={totals.taxBase} breakdown={totals.breakdown} vatTotal={totals.vatTotal} total={totals.total} />
            </div>
            {!minimumReached ? (
              <Alert variant="destructive">
                <AlertTitle>No llega al pedido mínimo</AlertTitle>
                <AlertDescription>
                  El pedido mínimo es de {formatEuros(minimumOrder)} sin IVA. Te faltan {formatEuros(minimumOrder.subtract(totals.taxBase))}.
                </AlertDescription>
              </Alert>
            ) : null}
            {hasProblems ? (
              <Alert variant="destructive">
                <AlertTitle>Revisa el carrito</AlertTitle>
                <AlertDescription>Hay productos que no se pueden pedir. Corrígelos o quítalos para continuar.</AlertDescription>
              </Alert>
            ) : null}
            <Separator />
            <section aria-labelledby="checkout" className="grid gap-3">
              <SectionHeader id="checkout" title="Entrega y confirmación" description="Elige el día de entrega, añade una nota si quieres y confirma el pedido." />
              <p className="text-muted-foreground text-sm">Los precios y el total se calculan de nuevo al confirmar, con tu tarifa vigente.</p>
              <CheckoutForm
                action={placeOrderAction}
                cartVersion={cart.version}
                dates={deliveryDates.map((date) => ({ value: date.toString(), label: capitalize(formatLongDate(date)) }))}
                disabled={hasProblems || !minimumReached}
              />
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
