# ADR-0020: Administration and operations — admin orders, consolidation, routes, delivery notes, company settings

- **Status:** Accepted (Milestone 4, product owner approval of the milestone
  plan on 2026-12-06)
- **Date:** 2026-12-06
- **Refines:**
  - ADR-0010 (who consolidates what);
  - ADR-0012 (confirms the PDF library and drops the stored PDF);
  - ADR-0019 (implements §2, §4, §5 and §6).
- **Changes the earlier plan in DATABASE.md:**
  - orders get no `delivery_route_id`;
  - delivery notes get no `pdf_storage_key`.

## Context
- Milestone 4 lets the business run its day in the application: find and
  move orders, prepare the goods, group customers into routes, and record
  what was delivered on immutable delivery notes.
- ADR-0019 fixed the configuration model: nominal weight on the format,
  actual weight on the delivery-note line, company settings, the valued
  choice and the price presentation.
- The pricing basis for variable weight is still pending. Nothing here may
  compute an amount from a delivered quantity or an actual weight.

## Decision

### 1. Modules and ports
- **`orders`** owns the order data, so it gains:
  - the admin queries: list with filters, detail, the day's orders;
  - the status options per role (`nextStatuses`, ADR-0010);
  - the preparation consolidation.
- **`delivery`** (new) owns routes, route assignments, delivery notes and
  their lines, and the `DeliveryNoteRenderer` port.
- **`company`** (new) owns `company_settings` and the logo.
- Cross-module needs are ports wired in `src/server/container.ts`:
  - delivery ← orders: `DeliveryOrderSource` (an order's snapshot, the
    day's orders);
  - orders ← delivery: `RouteCustomerSource` (the customers of a route, for
    the route filter);
  - delivery ← company: `CompanyDocumentSource` (the supplier block, or
    `COMPANY_DATA_INCOMPLETE`, and the default valued choice).
- Presentation of one module never imports another's. Routes join them
  through render props, as in M3.

### 2. Routes are a customer attribute
- `delivery_route_customers` has the customer as primary key: at most one
  route per customer.
- Routes are deactivated, never deleted. An inactive route cannot be
  assigned.
- The route sheet (`/admin/reparto`) and the order route filter use the
  customer's **current** route. Orders store no route.
- An issued delivery note snapshots the route name, so its history keeps
  the route it was delivered on.

### 3. Preparation consolidation
- One query reads the order lines of a delivery date in the chosen
  statuses. The domain (`consolidate`) sums them per product format (never
  across formats or units, ADR-0008), in integer thousandths.
- Default statuses: CONFIRMED, PREPARING and READY_FOR_DELIVERY. PENDING is
  optional. CANCELLED, IN_DELIVERY and DELIVERED are never included
  (ADR-0010).
- The CSV export runs the same use case. The file is built for Spanish
  spreadsheets:
  - UTF-8 with a BOM, `;` separator, decimal comma, CRLF;
  - cells that start with `= + - @`, a tab or a CR get a leading apostrophe
    (CSV formula injection).

### 4. Delivery-note lifecycle
- **States:** DRAFT → ISSUED → VOIDED. A draft can be discarded (deleted).
- **One active note per order:** at most one draft or issued note (partial
  unique index `delivery_notes_one_active_per_order`). Voided notes stay, so
  an order can show several.
- **When:** a note can be created and issued while the order is PREPARING,
  READY_FOR_DELIVERY, IN_DELIVERY or DELIVERED.
- **The order is untouched:** notes never change its status, items or
  totals. The admin changes the status separately.

### 5. Lines
- A draft copies each order line's snapshot: names, unit, decimals, nominal
  weight, requested quantity, unit price and VAT rate.
- **Delivered quantity:**
  - starts equal to the requested one;
  - must be ≥ 0 and use the format's decimals;
  - is not checked against the minimum or the increment, because it is a
    measured fact.
- **Actual weight:**
  - optional, in kg with up to 3 decimals, above 0;
  - only on lines with a nominal weight and something delivered
    (`ACTUAL_WEIGHT_NOT_ALLOWED`).
- Requested quantity, delivered quantity and actual weight never overwrite
  one another (ADR-0019 §2).

### 6. Issuing and voiding
- **Issuing** requires complete company data: legal name, tax id and fiscal
  address (`COMPANY_DATA_INCOMPLETE` otherwise).
- **Valued choice:** made per note, starting from the company default.
- **Number:** `ALB-YYYY-NNNNNN` from `app.next_document_number('ALB',
  year)`, using the year in the business time zone. Numbers are consecutive
  per year. A rolled-back issue may leave a gap: a delivery note is not an
  invoice.
- **Snapshot (`snapshot` jsonb):** the supplier block (logo key included),
  customer name and tax id, delivery address, order number, order date,
  delivery date and route name.
- **Voiding:** ISSUED → VOIDED with a reason. A new draft can then be
  created.
- **Database triggers freeze issued notes for every role:**
  - `app.protect_delivery_notes`: a draft may change its observations or
    become ISSUED; an issued note may only become VOIDED, touching only the
    void columns; a voided note never changes. The order, creator and
    creation time never change.
  - `app.protect_delivery_note_lines`: lines are added and changed only
    while their note is a DRAFT, and only `delivered_milli` and
    `actual_weight_milli` may change.

### 7. What a valued note shows
- **Valued notes** show each line's unit price and VAT rate, **without line
  amounts or totals** (product owner, 2026-12-06). This applies no billing
  rule while the pricing basis (ADR-0019 §3) is pending.
- **Non-valued notes** show quantities and weights only.
- Prices are always stored on the lines, whatever the choice.

### 8. PDF
- **Library:** `@react-pdf/renderer`, which confirms ADR-0012's preferred
  choice. It sits behind the `DeliveryNoteRenderer` port, in
  `delivery/infrastructure/pdf`.
- **Rendering:**
  - on demand, from the immutable note only: snapshot and lines, plus the
    snapshot's logo;
  - nothing is stored, so there is no `pdf_storage_key`;
  - a pure `toPrintable` function turns the note into Spanish text and is
    unit-tested; the React component only lays it out.
- **Content:**
  - every note says "Albarán — no válido como factura";
  - voided notes show "ANULADO" with the date and reason;
  - there is a "Recibí conforme" signature box.
- **Access:** admins only (`/admin/albaranes/[id]/pdf`, `no-store`).
  Customers do not see notes (pending question 4).

### 9. Company settings
- **One row:** inserted empty by the migration, with net prices
  (`NET_PLUS_VAT`) and non-valued notes by default. The admin edits it at
  `/admin/ajustes`. Every field may stay empty until issuing needs it.
- **Access:** readable by admins and active customers (the catalog needs
  the display mode); writable by admins.
- **Logo:**
  - stored in the existing private bucket under `company/logo-<uuid>`, with
    a new key per upload;
  - old logos are never deleted, because issued notes reference the key
    they were issued with;
  - PNG or JPEG only, since the PDF engine embeds no WebP
    (`LOGO_TYPE_NOT_ALLOWED`);
  - served to admins only.

### 10. Nominal weight and price display
- **Nominal weight** (`product_formats.nominal_weight_milli`):
  - optional, kg in thousandths, above 0 and up to 1,000 kg;
  - only for UNIT, PACKAGE and BOX;
  - shown in the catalog ("≈ 0,5 kg/paq.");
  - copied to `order_items.nominal_weight_milli` at checkout.
- **Price display** (`VAT_INCLUSIVE`):
  - the catalog, cart and order pages show the VAT-inclusive unit price
    first and the net price second;
  - totals always show base, VAT per rate and total;
  - stored values and calculations never change.

## Consequences
- The business can run a delivery day end to end. Amounts based on what was
  delivered wait for the manufacturer's pricing rule. When it arrives, it
  becomes a per-format setting and new fields on the note, with no rewrite.
- Delivery notes are immutable in the database, not only in the
  application. Corrections are always visible as a voided note plus a new
  one.
- Rendering on demand keeps one source of truth: the snapshot. The cost is
  CPU per download, which is acceptable at this volume.
- The route of a past order is not kept, only the route printed on its
  delivery note. If historical route reporting is ever needed, orders can
  gain a route snapshot then.

## Alternatives considered
- **Route on the order (`delivery_route_id`).** Rejected: it duplicates the
  customer's route and goes stale when the customer moves to another route.
- **Storing the PDF.** Rejected: it creates a second copy that can disagree
  with the snapshot, and needs storage and cleanup. It can be revisited if
  rendering ever becomes slow.
- **Line amounts on valued notes.** Rejected for now: the amount depends on
  the pending pricing basis.
- **Checking the format's minimum and increment on delivered quantities.**
  Rejected: a delivery is a measured fact, and partial or zero deliveries
  happen.
