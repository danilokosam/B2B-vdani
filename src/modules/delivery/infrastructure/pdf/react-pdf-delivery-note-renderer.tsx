import { renderToBuffer } from "@react-pdf/renderer";
import type { DeliveryNoteDocument, DeliveryNoteRenderer } from "../../application/ports";
import { DeliveryNotePdf } from "./delivery-note-document";
import { toPrintable } from "./printable";

/** PDF adapter (ADR-0012). Renders on demand from the immutable note; nothing is stored. */
export class ReactPdfDeliveryNoteRenderer implements DeliveryNoteRenderer {
  constructor(private readonly timeZone: string) {}

  async render(document: DeliveryNoteDocument): Promise<Uint8Array> {
    const { logo } = document;
    // Logos are PNG or JPEG (checked on upload); anything else is left out rather than failing the note.
    const format: "png" | "jpg" | null = logo?.contentType === "image/png" ? "png" : logo?.contentType === "image/jpeg" ? "jpg" : null;
    const image = logo && format ? { data: Buffer.from(logo.bytes), format } : null;
    const buffer = await renderToBuffer(<DeliveryNotePdf note={toPrintable(document, this.timeZone)} logo={image} />);
    return new Uint8Array(buffer);
  }
}
