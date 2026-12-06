import { Badge } from "@/shared/ui/components/badge";
import type { OrderStatus } from "../domain/order-status";
import { ORDER_STATUS_LABELS } from "./labels";

export function OrderStatusBadge({ status }: { readonly status: OrderStatus }) {
  const variant = status === "CANCELLED" ? "outline" : status === "PENDING" ? "secondary" : "default";
  return (
    <Badge variant={variant} data-testid="order-status">
      {ORDER_STATUS_LABELS[status]}
    </Badge>
  );
}
