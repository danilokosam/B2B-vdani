import { Badge } from "@/shared/ui/components/badge";
import type { CustomerStatus } from "../domain/customer";
import { CUSTOMER_STATUS_LABELS } from "./labels";

const VARIANTS: Record<CustomerStatus, "warning" | "success" | "destructive" | "outline"> = {
  PENDING_APPROVAL: "warning",
  ACTIVE: "success",
  REJECTED: "destructive",
  DEACTIVATED: "outline",
};

export function CustomerStatusBadge({ status }: { readonly status: CustomerStatus }) {
  return (
    <Badge variant={VARIANTS[status]} data-testid="customer-status">
      {CUSTOMER_STATUS_LABELS[status]}
    </Badge>
  );
}
