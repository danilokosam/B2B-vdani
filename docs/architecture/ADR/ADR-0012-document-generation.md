# ADR-0012: Delivery-note PDF generation behind a renderer port

- **Status:** Accepted (library choice to be confirmed in Milestone 4)
- **Date:** 2026-12-06

## Decision
- The `delivery` module defines `DeliveryNoteRenderer`:
  `render(snapshot: DeliveryNoteDocument): Promise<Uint8Array>`.
- The renderer receives the immutable snapshot (ADR-0009); it performs no
  queries and no calculations.
- Generated PDFs may be stored through a `FileStorage` port (Supabase Storage
  adapter) and are re-creatable from the snapshot.
- Numbering: `ALB-<year>-<6-digit sequence>` from a per-series/year counter row
  locked inside the issuing transaction (no duplicates under concurrency).
- **Preferred library:** `@react-pdf/renderer` (pure JavaScript, works in
  Vercel functions, declarative layout in React). Final decision and any
  deviation will be recorded in a superseding ADR in Milestone 4.
- Delivery notes are **not invoices** and must say so ("Albarán – no válido
  como factura").

## Alternatives considered
- Headless Chrome (Puppeteer/Playwright) HTML-to-PDF: best fidelity but large
  binaries and cold starts on serverless.
- pdf-lib / pdfkit: low-level drawing APIs, more code per layout.

## Consequences
Changing the PDF library affects one adapter.

## Future considerations
Customer signature capture on delivery (mobile) could be added to the snapshot.
