# ADR-0019: Configuration model — formats and weights, company settings, delivery notes, price presentation

- **Status:** Accepted (approved by the product owner on 2026-12-06; the
  variable-weight pricing rule stays **pending manufacturer confirmation**)
- **Date:** 2026-12-06
- **Refines / partially supersedes:**
  - ADR-0007 (presentation);
  - ADR-0008 (formats);
  - ADR-0009 (snapshots);
  - ADR-0012 (delivery notes);
  - ADR-0013 (where settings live);
  - ADR-0016 §3 (price display);
  - ADR-0018 §1 and §3 (weights, company data).
  See "Relationship with previous ADRs".

## Context
- The manufacturer's commercial and operational rules are not fully known.
- The product owner wants the application configurable where the business
  genuinely varies, without hard-coded assumptions and without options added
  only for flexibility.
- This ADR fixes the configuration model and its ownership before
  Milestone 4. It changes no existing behaviour: Milestones 0–3 stay as
  they are.

## Decision

### 1. Principles
- A setting exists only where the business is known to vary or a pending
  answer needs it. Each setting has one owner: company, customer, product or
  product format.
- **Stored financial data and its presentation are separate:**
  - money is stored net, in integer cents, with VAT in basis points and
    totals per ADR-0007;
  - settings change how amounts are *shown*, never how they are computed or
    stored.
- Historical records are snapshots (ADR-0009). A setting changed later never
  rewrites an order or an issued delivery note.
- Controls follow the kind of value:
  - selects for mutually exclusive choices;
  - checkboxes for independent options and for the delivery weekdays;
  - numeric inputs for quantities, limits and amounts;
  - a time input for the cutoff;
  - a textarea for legal text.

### 2. Product formats: nominal weight vs actual weight
- **Nominal weight belongs to the product format**: an optional
  `nominal_weight_milli` (kg in thousandths), only for non-kilogram units.
- **Actual weight belongs to the delivery-note line**: an optional
  `actual_weight_milli`, recorded by the admin while the note is a draft.
- The two are **always independent**. The actual weight **never overwrites**
  the nominal weight, and neither changes the ordered quantity.
- Configuration is **per format, not per product**, so the formats of one
  product can differ. For example, "Kilo" is sold by weight while
  "Paquete ~500 g" is a package with a nominal weight.
- The sale type is **derived**, so contradictory combinations cannot exist:

  | Sale type | Rule | Example |
  |---|---|---|
  | By weight | `unit = KILOGRAM`; the quantity *is* the weight | "Kilo": order 5,15 kg |
  | Package with nominal weight | unit package, unit or box **with** `nominal_weight_milli` | "Paquete ~500 g" |
  | Fixed units | unit package, unit or box **without** nominal weight | "Caja 12 uds" |

- From M4, new order items also snapshot the format's nominal weight
  (nullable column). Existing orders are untouched.

### 3. Variable-weight pricing — three bases, decision pending
**Not decided.** Three bases are possible:

| Basis | Line amount |
|---|---|
| **Ordered quantity** | ordered quantity × unit price (as at checkout) |
| **Delivered quantity** | delivered quantity, in the format's unit, × unit price |
| **Actual measured weight** | actual weight × price per kg; for a nominal package the price per kg is the package price ÷ nominal weight |

**Example 1: package with nominal weight.**
- Format "Paquete ~500 g" at 4,00 €/package, i.e. 8,00 €/kg nominal.
- Ordered 10 packages; delivered 9 packages, weighed together at 4,680 kg.

| Basis | Calculation | Line net |
|---|---|---|
| Ordered quantity | 10 × 4,00 € | 40,00 € |
| Delivered quantity | 9 × 4,00 € | 36,00 € |
| Actual weight | 4,680 kg × (4,00 € ÷ 0,500 kg) | 37,44 € |

**Example 2: sold by weight.**
- Format "Kilo" at 12,50 €/kg. Ordered 5,000 kg, delivered 5,150 kg.
- Ordered basis: 62,50 €.
- Delivered basis, which here equals the actual weight: 5,150 × 12,50 =
  64,375, rounded half up per ADR-0007 to **64,38 €**.

**What this means for M4:**
- A nominal weight does **not** imply billing by actual weight. Nothing
  assumes that every weight-related product is billed by its actual weight.
- The manufacturer must confirm which basis applies and whether it varies
  by product or format.
- M4 records quantities and weights. The line amount of a valued note is
  computed by one isolated domain function, **implemented only after
  confirmation**. If the confirmation is still missing when that task starts,
  the product owner is asked first.
- If the basis varies by product, a per-format select `valuation_basis`
  (ordered / delivered / actual weight) is added then, not before.
- Recording delivered quantities and actual weights, non-valued notes and
  the PDF do not depend on this answer.

### 4. VAT presentation
- Company setting `price_display_mode`, a select:
  - `NET_PLUS_VAT` (**default**, the current behaviour): net price, VAT
    shown separately;
  - `VAT_INCLUSIVE`: unit prices shown including VAT.
- It never changes the calculations. Cart, order and delivery-note totals
  always show the tax base, VAT per rate and the total, because per-unit
  gross rounding need not add up to totals rounded per rate (ADR-0007).
- **No customer-specific presentation setting in the MVP.**

### 5. Company settings (`company_settings`, single row, admin-editable)
- The fields are typed columns, not a key-value store, so they are validated
  and snapshotted reliably.
- Ordinary changes to company data need no code change.

| Field | Required to issue a delivery note | Control |
|---|---|---|
| Legal name, CIF/NIF, fiscal address (line, postal code, city, province) | Yes (`COMPANY_DATA_INCOMPLETE` otherwise) | Text |
| Commercial name, phone, email | No | Text |
| Logo (private storage, validated like product images) | No | File |
| Registro Mercantil, RGSEAA number | No | Text |
| Additional legal text for delivery notes (≤ 1000 characters) | No | Textarea |
| Price display mode | — (default `NET_PLUS_VAT`) | Select |
| Default delivery-note type: valued / non-valued | — | Select |

- A replaced logo is stored under a new key. The old one is kept while an
  issued note references it, so notes can be re-rendered.

### 6. Delivery notes: valued or non-valued, immutable once issued
- The company setting gives the **default**. The admin **chooses per note**
  when issuing it; the choice starts from the default.
- An issued note is **immutable**: its content, lines, snapshot and
  valued flag are enforced by the database and the use case.
- **Corrections are explicit:**
  - void the note, with a reason, which keeps it in history;
  - issue a new note with a new number, which may also change the valued
    choice.
- The snapshot at issue holds:
  - company data, including the logo key and legal fields;
  - customer and delivery address;
  - the order number;
  - per line: product name, SKU, format, unit, decimals, nominal weight,
    requested quantity, delivered quantity, actual weight, **unit price and
    VAT rate**.

  **Prices are stored even on non-valued notes**: the valued flag only
  decides what is printed. Planned `unit_price_cents` is therefore NOT NULL.
- The totals of a valued note are snapshotted too, once the valuation rule
  of §3 is confirmed.

### 7. Historical financial snapshots
- **Orders** keep the prices, VAT rates and amounts calculated at checkout.
  This was implemented in M3, and a database trigger freezes everything
  except the status.
- **Delivery notes** keep their own financial snapshot at issue.
- Later changes never modify historical orders or issued notes. This covers
  price lists, product VAT rates, formats (including nominal weight),
  company data and the presentation setting.
- The UI always distinguishes **stored** data (snapshots) from
  **presentation** (display mode, valued or non-valued rendering).

### 8. Ownership summary
| Setting | Owner | Admin-editable | Affects history | DB change | MVP |
|---|---|---|---|---|---|
| Delivery rules (weekdays, cutoff, lead, horizon, minimum, blackouts) | Company (`delivery_settings`) | Yes | No | Done (M3) | Done |
| Company identity, legal fields, logo | Company | Yes | Snapshotted on issue | New table | M4 |
| Price display mode | Company | Yes | No (presentation) | Column | M4 |
| Default valued / non-valued | Company | Yes | Each note stores its own choice | Column | M4 |
| Unit, decimals, minimum, step | Product format | Yes | Snapshotted on orders | Done (M2) | Done |
| Nominal weight | Product format | Yes | Snapshotted on new orders and notes | Column on formats and order items | M4 |
| Actual weight | Delivery-note line | Yes (draft only) | Part of the issued note | Column | M4 |
| VAT rate | Product | Yes | Snapshotted on orders and notes | Done (M2) | Done |
| Valuation basis | Product format | Yes | Would be snapshotted | Column | **Only if confirmed to vary** |
| Weight tolerance | Product format | — | — | — | **Not in M4** |
| Price display per customer | Customer | — | — | — | **Not in MVP** |
| Valued default per customer | Customer | — | — | — | **Not in M4** |
| Recargo de equivalencia | Customer + company | — | Would be snapshotted | Several (ADR-0018 §2) | **Not in M4** |

## Out of M4 scope
The following can be reconsidered when the manufacturer confirms a real
need:
- recargo de equivalencia;
- weight tolerance;
- customer-specific presentation settings;
- customer-specific valued / non-valued defaults;
- the per-format valuation basis, unless confirmed to vary.

## Questions pending manufacturer confirmation
1. Is the amount based on the ordered quantity, the delivered quantity or
   the actual weight (§3)? Is it the same for every product?
2. Which products are sold by weight, which are packages with a nominal
   weight (and what weight), and which are fixed units?
3. Is there a permitted weight tolerance?
4. Should customers see the delivered quantities, actual weights and
   resulting amounts?
5. Recargo de equivalencia:
   - Does any customer need it?
   - Where should it appear?
   - Which rates apply?
6. What legal or sanitary information must delivery notes carry (Registro
   Mercantil, RGSEAA, legal text)?
7. Are wholesale prices communicated with or without VAT? This sets the
   default display mode.
8. Should delivery notes be valued or non-valued by default?

## Relationship with previous ADRs
These ADRs remain valid; this one refines them where noted.
- **ADR-0007:** the presentation setting is now a concrete company column.
  The calculation and rounding rules are unchanged.
- **ADR-0008:** formats gain an optional nominal weight. The quantity rules
  are unchanged. The sale type is derived, not stored.
- **ADR-0009:** delivery-note snapshots now include the nominal weight, the
  actual weight and always the unit price. Order items snapshot the nominal
  weight from M4.
- **ADR-0012:**
  - the valued choice is made per note, defaulting from company settings;
  - voiding requires a reason;
  - numbering uses `app.next_document_number('ALB', year)` (ADR-0017).
- **ADR-0013 (partly superseded):**
  - delivery rules live in `delivery_settings` (ADR-0017), not in
    `company_settings`;
  - `company_settings` holds company identity, legal fields and
    presentation and document defaults.
- **ADR-0016 §3:** the provisional display becomes the default value
  `NET_PLUS_VAT` of the new setting.
- **ADR-0018:**
  - §1 is refined by the three explicit pricing bases and the separation of
    nominal and actual weight;
  - §3 is superseded where it deferred extra legal fields: they now exist as
    **optional** data (Registro Mercantil, RGSEAA, legal text), because
    holding data is not a business rule.

## Alternatives considered
- **Weight configuration per product:** prevents formats of one product from
  differing; rejected.
- **An explicit `sale_type` column next to unit and nominal weight:** allows
  contradictory states; rejected in favour of derivation.
- **A key-value table for company settings:** weak validation and weak
  snapshots; rejected.
- **A null unit price on non-valued notes:** prevents reissuing as valued
  from the same data and loses history; rejected.
- **Adding a valuation basis, tolerance and customer overrides now:**
  configuration for its own sake before any confirmed need; rejected.

## Consequences
- M4 adds:
  - `company_settings`;
  - nominal weight on formats and order items;
  - actual weight and a NOT NULL unit price on delivery-note lines;
  - per-note valued choice;
  - price display mode.
- Only the valued-note amount waits for the manufacturer.
- No change to M3 behaviour. The nominal-weight snapshot on order items
  starts with M4.
