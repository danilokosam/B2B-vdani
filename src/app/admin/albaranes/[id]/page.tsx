import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { UNIT_SHORT } from "@/modules/catalog/presentation/labels";
import { toDraftLine } from "@/modules/delivery/presentation/admin/draft-line";
import { DraftNoteForm } from "@/modules/delivery/presentation/admin/draft-note-form";
import { IssueNoteForm } from "@/modules/delivery/presentation/admin/issue-note-form";
import { VoidNoteForm } from "@/modules/delivery/presentation/admin/void-note-form";
import { NoteStatusBadge } from "@/modules/delivery/presentation/note-status-badge";
import { getContainer } from "@/server/container";
import { Quantity } from "@/shared/kernel/quantity";
import { ActionButton } from "@/shared/ui/components/action-button";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/components/alert";
import { buttonVariants } from "@/shared/ui/components/button";
import { PageSkeleton } from "../../../_components/page-skeleton";
import { Separator } from "@/shared/ui/components/separator";
import { formatDateTime } from "@/shared/ui/lib/format";
import { formatEuros, formatPercentFromBasisPoints, formatQuantity } from "@/shared/ui/lib/money-format";
import { AppShell } from "../../../_components/app-shell";
import { requireAdminPage } from "../../../_components/guards";
import { discardDraftAction, issueAction, saveDraftAction, voidAction } from "./actions";
import { FileText } from "lucide-react";
import { BackLink } from "@/shared/ui/components/back-link";
import { PageHeader, SectionHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../../_components/page-help";

export const metadata: Metadata = { title: "Albarán" };

const quantity = (milli: number) => formatQuantity(Quantity.fromMilli(milli).toDecimalString());

export default function DeliveryNotePage({ params }: PageProps<"/admin/albaranes/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <NoteContent params={params} />
    </Suspense>
  );
}

async function NoteContent({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminPage();
  const { id } = await params;
  const result = await getContainer().delivery.getNote(session, id);
  if (!result.ok) notFound();
  const { note, orderNumber, customerBusinessName, defaultValued, companyComplete } = result.value;
  const snapshot = note.snapshot;

  return (
    <AppShell session={session}>
      <article className="grid gap-6">
        <BackLink href={`/admin/pedidos/${note.orderId}`}>Pedido {orderNumber}</BackLink>
        <PageHeader
          title={note.number ? `Albarán ${note.number}` : "Borrador de albarán"}
          {...helpFor("/admin/albaranes/[id]")}
          meta={<NoteStatusBadge status={note.status} />}
          actions={
            note.status !== "DRAFT" ? (
              <a href={`/admin/albaranes/${note.id}/pdf`} target="_blank" rel="noopener" className={buttonVariants({ variant: "outline" })}>
                <FileText aria-hidden />
                Ver PDF
              </a>
            ) : null
          }
        />
        <p className="text-muted-foreground text-sm">
          {snapshot?.customer.businessName ?? customerBusinessName} · Pedido {orderNumber}
          {note.issuedAt ? ` · Emitido ${formatDateTime(note.issuedAt)}` : ""}
          {note.valued === null ? "" : note.valued ? " · Valorado" : " · Sin precios"}
          {snapshot?.routeName ? ` · Ruta ${snapshot.routeName}` : ""}
        </p>

        {note.status === "VOIDED" ? (
          <Alert variant="destructive">
            <AlertTitle>Albarán anulado</AlertTitle>
            <AlertDescription>
              {note.voidedAt ? `${formatDateTime(note.voidedAt)}. ` : ""}Motivo: {note.voidedReason}
            </AlertDescription>
          </Alert>
        ) : null}

        {note.status === "DRAFT" ? (
          <>
            <section aria-labelledby="delivered" className="grid gap-3">
              <SectionHeader id="delivered" title="Lo entregado" description="Anota lo que realmente se entrega de cada producto. Puedes guardar el borrador y seguir más tarde." help={<p>Si un producto tiene peso nominal, puedes anotar también el peso real en kilos. El pedido no se modifica.</p>} />
              <p className="text-muted-foreground text-sm">
                Anota la cantidad entregada (0 si no se entregó) y, en productos de peso variable, el peso real. El pedido no cambia.
              </p>
              <DraftNoteForm action={saveDraftAction.bind(null, note.id)} lines={note.lines.map(toDraftLine)} observations={note.observations} unitShort={UNIT_SHORT} />
            </section>
            <Separator />
            <section aria-labelledby="issue" className="grid gap-3">
              <SectionHeader id="issue" title="Emitir" description="Al emitirlo, el albarán recibe su número y ya no se puede cambiar." help={<p>Valorado: muestra el precio unitario y el IVA de cada línea, sin importes ni totales. Sin valorar: solo cantidades y pesos.</p>} />
              {companyComplete ? (
                <>
                  <p className="text-muted-foreground text-sm">Guarda antes los cambios del borrador: se emite lo último guardado.</p>
                  <IssueNoteForm action={issueAction.bind(null, note.id)} defaultValued={defaultValued} />
                </>
              ) : (
                <Alert variant="warning">
                  <AlertTitle>Faltan datos de la empresa</AlertTitle>
                  <AlertDescription>
                    Completa la razón social, el CIF/NIF y la dirección fiscal en{" "}
                    <Link href="/admin/ajustes" className="underline underline-offset-4">
                      Ajustes
                    </Link>{" "}
                    para poder emitir.
                  </AlertDescription>
                </Alert>
              )}
              <ActionButton
                action={discardDraftAction.bind(null, note.id, note.orderId)}
                variant="outline"
                pendingLabel="Descartando…"
                confirmMessage="¿Descartar este borrador?"
                className="justify-self-start"
              >
                Descartar borrador
              </ActionButton>
            </section>
          </>
        ) : (
          <>
            <section aria-labelledby="lines" className="grid gap-3">
              <SectionHeader id="lines" title="Líneas" description="Lo que se pidió y lo que se entregó de cada producto." />
              <ul className="divide-y rounded-lg border">
                {note.lines.map((line) => (
                  <li key={line.id} className="grid gap-1 p-3 sm:grid-cols-[1fr_auto]" data-testid="note-line">
                    <div>
                      <p className="font-medium">
                        {line.productName} · {line.formatName} <span className="text-muted-foreground text-xs">Ref. {line.sku}</span>
                      </p>
                      <p className="text-muted-foreground text-xs">
                        Pedido {quantity(line.requestedMilli)} {UNIT_SHORT[line.unit]} · Entregado {quantity(line.deliveredMilli)} {UNIT_SHORT[line.unit]}
                        {line.actualWeightMilli !== null ? ` · Peso real ${quantity(line.actualWeightMilli)} kg` : ""}
                      </p>
                    </div>
                    {note.valued ? (
                      <p className="text-sm sm:text-right">
                        {formatEuros(line.unitPrice)} / {UNIT_SHORT[line.unit]} · IVA {formatPercentFromBasisPoints(line.vatRateBp)}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
              {note.observations ? <p className="text-sm whitespace-pre-line">Observaciones: {note.observations}</p> : null}
            </section>
            {note.status === "ISSUED" ? (
              <section aria-labelledby="void" className="grid gap-3">
                <SectionHeader id="void" title="Corregir" description="Si el albarán tiene un error, anúlalo indicando el motivo y crea uno nuevo desde el pedido." />
                <p className="text-muted-foreground text-sm">Un albarán emitido no se modifica: se anula indicando el motivo y se crea uno nuevo desde el pedido.</p>
                <VoidNoteForm action={voidAction.bind(null, note.id)} />
              </section>
            ) : null}
          </>
        )}
      </article>
    </AppShell>
  );
}
