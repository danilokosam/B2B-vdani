import { Badge } from "@/shared/ui/components/badge";
import type { OrderStatus } from "../domain/order-status";

type Variant = "warning" | "info" | "default" | "success" | "outline";

/** Waiting for us = warning; under way = info; ready to go = brand; done = success. */
const VARIANTS: Record<OrderStatus, Variant> = {
  PENDING: "warning",
  CONFIRMED: "info",
  PREPARING: "info",
  READY_FOR_DELIVERY: "default",
  IN_DELIVERY: "default",
  DELIVERED: "success",
  CANCELLED: "outline",
};
import { ORDER_STATUS_LABELS } from "./labels";

export function OrderStatusBadge({ status }: { readonly status: OrderStatus }) {
  return (
    <Badge variant={VARIANTS[status]} data-testid="order-status">
      {ORDER_STATUS_LABELS[status]}
    </Badge>
  );
}
