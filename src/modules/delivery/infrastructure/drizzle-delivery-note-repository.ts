import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { Database, DatabaseTransaction } from "@/shared/infrastructure/db/client";
import { isUniqueViolation } from "@/shared/infrastructure/db/errors";
import { withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import { conflictError, InfrastructureError, type AppError } from "@/shared/kernel/errors";
import { Money } from "@/shared/kernel/money";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { DeliveryNote, DeliveryNoteRepository, DeliveryNoteSnapshot, IssueRequest } from "../application/ports";
import { formatDeliveryNoteNumber, type DeliveryNoteLine, type NewDeliveryNoteLine } from "../domain/delivery-note";
import { deliveryNoteLines, deliveryNotes } from "./persistence/delivery.schema";

const NOTE_SERIES = "ALB";
const ONE_ACTIVE_KEY = "delivery_notes_one_active_per_order";

const notDraft = () => err(conflictError("DELIVERY_NOTE_NOT_DRAFT", "The delivery note is no longer a draft"));
const notIssued = () => err(conflictError("DELIVERY_NOTE_NOT_ISSUED", "The delivery note is no longer issued"));

type NoteRow = typeof deliveryNotes.$inferSelect;
type LineRow = typeof deliveryNoteLines.$inferSelect;

function toLine(row: LineRow): DeliveryNoteLine {
  return {
    id: row.id,
    orderItemId: row.orderItemId,
    position: row.position,
    productName: row.productName,
    sku: row.sku,
    formatName: row.formatName,
    unit: row.unit,
    decimals: row.decimals,
    nominalWeightMilli: row.nominalWeightMilli,
    requestedMilli: row.requestedMilli,
    deliveredMilli: row.deliveredMilli,
    actualWeightMilli: row.actualWeightMilli,
    unitPrice: Money.fromCents(row.unitPriceCents),
    vatRateBp: row.vatRateBp,
  };
}

function toNote(row: NoteRow, lines: readonly LineRow[]): DeliveryNote {
  return {
    id: row.id,
    orderId: row.orderId,
    status: row.status,
    number: row.number,
    valued: row.valued,
    issuedAt: row.issuedAt,
    observations: row.observations,
    // Written only by `issue` below, from a typed snapshot.
    snapshot: (row.snapshot as DeliveryNoteSnapshot | null) ?? null,
    voidedAt: row.voidedAt,
    voidedReason: row.voidedReason,
    createdAt: row.createdAt,
    lines: lines.map(toLine),
  };
}

export class DrizzleDeliveryNoteRepository implements DeliveryNoteRepository {
  constructor(private readonly db: Database) {}

  private async load(tx: DatabaseTransaction, rows: readonly NoteRow[]): Promise<DeliveryNote[]> {
    if (rows.length === 0) return [];
    const lines = await tx
      .select()
      .from(deliveryNoteLines)
      .where(inArray(deliveryNoteLines.deliveryNoteId, rows.map((row) => row.id)))
      .orderBy(asc(deliveryNoteLines.position));
    return rows.map((row) => toNote(row, lines.filter((line) => line.deliveryNoteId === row.id)));
  }

  async findById(actor: Actor, noteId: string): Promise<DeliveryNote | null> {
    const [note] = await withUserContext(this.db, actor, async (tx) =>
      this.load(tx, await tx.select().from(deliveryNotes).where(eq(deliveryNotes.id, noteId))),
    );
    return note ?? null;
  }

  async listForOrder(actor: Actor, orderId: string): Promise<readonly DeliveryNote[]> {
    return withUserContext(this.db, actor, async (tx) =>
      this.load(tx, await tx.select().from(deliveryNotes).where(eq(deliveryNotes.orderId, orderId)).orderBy(desc(deliveryNotes.createdAt))),
    );
  }

  async createDraft(
    actor: Actor,
    draft: { readonly orderId: string; readonly createdByUserId: string; readonly lines: readonly NewDeliveryNoteLine[] },
  ): Promise<Result<{ noteId: string }, AppError>> {
    try {
      const noteId = await withUserContext(this.db, actor, async (tx) => {
        const [note] = await tx
          .insert(deliveryNotes)
          .values({ orderId: draft.orderId, createdByUserId: draft.createdByUserId })
          .returning({ id: deliveryNotes.id });
        if (!note) throw new InfrastructureError("Delivery note insert returned no row");
        if (draft.lines.length > 0) {
          await tx.insert(deliveryNoteLines).values(
            draft.lines.map((line) => ({
              deliveryNoteId: note.id,
              orderItemId: line.orderItemId,
              position: line.position,
              productName: line.productName,
              sku: line.sku,
              formatName: line.formatName,
              unit: line.unit,
              decimals: line.decimals,
              nominalWeightMilli: line.nominalWeightMilli,
              requestedMilli: line.requestedMilli,
              deliveredMilli: line.deliveredMilli,
              actualWeightMilli: line.actualWeightMilli,
              unitPriceCents: line.unitPrice.cents,
              vatRateBp: line.vatRateBp,
            })),
          );
        }
        return note.id;
      });
      return ok({ noteId });
    } catch (error) {
      if (isUniqueViolation(error, ONE_ACTIVE_KEY)) return err(conflictError("DELIVERY_NOTE_EXISTS", "The order already has a delivery note"));
      throw error;
    }
  }

  /** Locks the note row so concurrent edits, issues and voids are serialized. */
  private async lockStatus(tx: DatabaseTransaction, noteId: string) {
    const [row] = await tx.select({ status: deliveryNotes.status }).from(deliveryNotes).where(eq(deliveryNotes.id, noteId)).for("update");
    return row?.status ?? null;
  }

  async saveDraft(
    actor: Actor,
    noteId: string,
    draft: { readonly observations: string | null; readonly lines: readonly DeliveryNoteLine[] },
  ): Promise<Result<void, AppError>> {
    return withUserContext(this.db, actor, async (tx) => {
      if ((await this.lockStatus(tx, noteId)) !== "DRAFT") return notDraft();
      await tx.update(deliveryNotes).set({ observations: draft.observations }).where(eq(deliveryNotes.id, noteId));
      for (const line of draft.lines) {
        await tx
          .update(deliveryNoteLines)
          .set({ deliveredMilli: line.deliveredMilli, actualWeightMilli: line.actualWeightMilli })
          .where(and(eq(deliveryNoteLines.id, line.id), eq(deliveryNoteLines.deliveryNoteId, noteId)));
      }
      return ok(undefined);
    });
  }

  async deleteDraft(actor: Actor, noteId: string): Promise<Result<void, AppError>> {
    const deleted = await withUserContext(this.db, actor, (tx) =>
      tx
        .delete(deliveryNotes)
        .where(and(eq(deliveryNotes.id, noteId), eq(deliveryNotes.status, "DRAFT")))
        .returning({ id: deliveryNotes.id }),
    );
    return deleted.length > 0 ? ok(undefined) : notDraft();
  }

  async issue(actor: Actor, request: IssueRequest): Promise<Result<{ number: string }, AppError>> {
    return withUserContext(this.db, actor, async (tx) => {
      if ((await this.lockStatus(tx, request.noteId)) !== "DRAFT") return notDraft();
      const numbered = (await tx.execute(sql`select app.next_document_number(${NOTE_SERIES}, ${request.year}) as value`)) as unknown as {
        value: string | number;
      }[];
      const sequence = Number(numbered[0]?.value);
      if (!Number.isSafeInteger(sequence)) throw new InfrastructureError("Delivery note number could not be assigned");
      const number = formatDeliveryNoteNumber(request.year, sequence);
      await tx
        .update(deliveryNotes)
        .set({
          status: "ISSUED",
          number,
          valued: request.valued,
          snapshot: request.snapshot,
          issuedAt: request.issuedAt,
          issuedByUserId: request.issuedByUserId,
        })
        .where(eq(deliveryNotes.id, request.noteId));
      return ok({ number });
    });
  }

  async void(actor: Actor, request: { readonly noteId: string; readonly reason: string; readonly at: Date; readonly userId: string }): Promise<Result<void, AppError>> {
    return withUserContext(this.db, actor, async (tx) => {
      if ((await this.lockStatus(tx, request.noteId)) !== "ISSUED") return notIssued();
      await tx
        .update(deliveryNotes)
        .set({ status: "VOIDED", voidedAt: request.at, voidedReason: request.reason, voidedByUserId: request.userId })
        .where(eq(deliveryNotes.id, request.noteId));
      return ok(undefined);
    });
  }
}
