import { Badge } from "@/shared/ui/components/badge";
import type { DeliveryNoteStatus } from "../domain/delivery-note";
import { NOTE_STATUS_LABELS } from "./labels";

export function NoteStatusBadge({ status }: { readonly status: DeliveryNoteStatus }) {
  const variant = status === "VOIDED" ? "destructive" : status === "DRAFT" ? "warning" : "success";
  return (
    <Badge variant={variant} data-testid="note-status">
      {NOTE_STATUS_LABELS[status]}
    </Badge>
  );
}
