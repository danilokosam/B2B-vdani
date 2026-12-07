import Link from "next/link";
import { ActionButton } from "@/shared/ui/components/action-button";
import { formatDateTime } from "@/shared/ui/lib/format";
import type { FormState } from "@/shared/ui/lib/form-state";
import type { OrderDeliveryNotes as Summary } from "../../application/delivery-notes";
import { NoteStatusBadge } from "../note-status-badge";

/** The delivery notes of an order (voided ones included) and the way to start a new one. */
export function OrderDeliveryNotes({
  summary,
  createAction,
}: {
  readonly summary: Summary;
  readonly createAction: (state: FormState, data: FormData) => Promise<FormState>;
}) {
  return (
    <div className="grid gap-3">
      {summary.notes.length > 0 ? (
        <ul className="divide-y rounded-lg border" aria-label="Albaranes">
          {summary.notes.map((note) => (
            <li key={note.id} className="link-card hover:bg-muted/50 flex flex-wrap items-center justify-between gap-2 p-3" data-testid="order-note">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/admin/albaranes/${note.id}`} className="link-card-target font-medium">
                  {note.number ?? "Borrador"}
                </Link>
                <NoteStatusBadge status={note.status} />
                <span className="text-muted-foreground text-xs">
                  {note.issuedAt ? `Emitido ${formatDateTime(note.issuedAt)}` : `Creado ${formatDateTime(note.createdAt)}`}
                  {note.valued === null ? "" : note.valued ? " · valorado" : " · sin precios"}
                </span>
              </div>
              {note.status !== "DRAFT" ? (
                <a href={`/admin/albaranes/${note.id}/pdf`} className="text-sm underline underline-offset-4" target="_blank" rel="noopener">
                  PDF
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">Todavía no hay albaranes.</p>
      )}
      {summary.canCreate ? (
        <ActionButton action={createAction} pendingLabel="Creando…" className="justify-self-start">
          Crear albarán
        </ActionButton>
      ) : summary.notes.every((note) => note.status === "VOIDED") ? (
        <p className="text-muted-foreground text-sm">El albarán se crea cuando el pedido pasa a «En preparación».</p>
      ) : null}
      {!summary.companyComplete ? (
        <p className="text-muted-foreground text-sm">
          Para emitir albaranes faltan datos de la empresa: complétalos en{" "}
          <Link href="/admin/ajustes" className="underline underline-offset-4">
            Ajustes
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}
