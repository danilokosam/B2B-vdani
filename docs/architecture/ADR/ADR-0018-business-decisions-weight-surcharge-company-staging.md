# ADR-0018: Variable weight, equivalence surcharge, company data and staging

- **Status:** Accepted (parts marked *pending* await manufacturer confirmation)
- **Date:** 2026-12-06
- **Refines:** ADR-0007 (money and VAT), ADR-0009 (snapshots), ADR-0012 (delivery-note documents), ADR-0013 (configurable settings)
- **Source:** product-owner decisions of 2026-12-06 on the four Milestone 0 business questions

## Context
Milestone 0 left four business questions open. The product owner answered
them on 2026-12-06 during Milestone 3, asking that:
- they be documented after Milestone 3 without changing its scope;
- confirmed decisions be kept apart from what the manufacturer still has to
  confirm;
- no unconfirmed rule be implemented.

This ADR records the answers. Each section ends with what is still pending.

## Decision

### 1. Variable weight (catch weight)
**Confirmed:**
- An order records the **requested quantity**:
  - `order_items.quantity_milli` is immutable (ADR-0009, enforced since M3);
  - it is **never overwritten** with what was delivered.
- The **actually delivered quantity** is recorded separately, on the
  delivery-note line: `delivery_note_lines.requested_quantity_milli` and
  `delivered_quantity_milli`, independent columns (M4).
- Both kinds of product stay supported, each defined by its format's unit
  and rule (ADR-0008):
  - weight-based (kilogram, decimals);
  - unit-based (unit, package, box).
- The order total stays what it is today: computed at placement from the
  requested quantity, and never recalculated afterwards.

**Preferred, pending manufacturer confirmation:**
- Bill by the actual delivered weight. Until it is confirmed, nothing
  computes an amount from the delivered quantity.
- In M4 the valued delivery note keeps the line amount basis
  (requested vs delivered) in **one isolated domain function**. If the rule
  is still unconfirmed when that M4 task starts, the product owner is asked
  before it is implemented. Recording delivered quantities does not depend
  on the answer.

### 2. Recargo de equivalencia (equivalence surcharge)
**Confirmed:**
- It is **not applied to any customer**. It is never applied globally, and
  no rate or rule is hard-coded.
- The tax model stays extensible: VAT is grouped per rate (ADR-0007), and
  order snapshots store the net, VAT and total amounts. A surcharge would be
  an **additional, opt-in line** next to VAT.

**If it is confirmed later, the expected shape (not implemented):**
- a per-customer flag set by an admin;
- surcharge rates per VAT rate as configuration data;
- additive snapshot columns on orders and delivery notes, so history keeps
  its original amounts.

### 3. Supplier (company) data on delivery notes
**Confirmed:**
- Supplier data is **configuration**, never hard-coded: a single
  `company_settings` row, editable by admins.
- Fields:
  - legal name and commercial name;
  - CIF/NIF, validated like customer tax ids;
  - fiscal address: line, postal code, city, province;
  - phone and email;
  - logo, an image in private storage with the same validation as product
    images (ADR-0016).
- Delivery notes **snapshot** it when issued (ADR-0009). Editing the company
  data later never changes an issued note.
- A delivery note cannot be issued while the required fields are missing
  (legal name, tax id, fiscal address); the error is
  `COMPANY_DATA_INCOMPLETE`.
- Planned for **Milestone 4**, before delivery notes are issued, at
  `/admin/ajustes`.

**Pending:** whether delivery notes must print extra legal or sanitary data
(see the questions below). No such fields are added until it is confirmed.

### 4. Staging environment
**Confirmed: yes.** Planned for **Milestone 5**, together with the
production deployment.
- **Two hosted environments, fully separate:**
  - each has its own Supabase project (EU region): separate database, Auth
    users, Storage and API keys;
  - each has its own Vercel environment variables.
- **No secret is shared** between them.
- Vercel production deploys `main` with the production variables. Staging
  uses Vercel's Preview environment, whose variables point only at the
  staging Supabase project.
- Migrations go to staging first, then to production (`supabase db push`
  per project).
- **Production customer data is never used for testing:**
  - no production dumps or copies into staging, local or CI;
  - staging holds only fictitious data, so it also hosts the demo profile the
    product owner asked for (ROADMAP M5).
- Destructive tests (integration, E2E) keep running only against local
  Supabase (developer machine and CI). On staging, only non-destructive smoke
  checks run. Nothing runs against production.

## Questions still pending manufacturer confirmation
1. **Variable weight:**
   - Is the amount based on the delivered weight?
   - Which products are sold by weight, and which are packs with a nominal
     weight?
   - Is there a tolerance (e.g. ± %) beyond which the customer must be told
     or must accept?
   - Should the customer see the delivered weight and adjusted amount in the
     app?
   - When is the weight known (at preparation, at delivery)?
2. **Recargo de equivalencia:**
   - Does any current customer require it?
   - Should it appear on orders and valued delivery notes, or only on
     invoices (which are out of scope)?
   - Which rates apply? Confirm with the business's tax advisor.
3. **Delivery-note content:** besides the fields above, must notes print
   other data, such as the Registro Mercantil entry, the sanitary
   registration number (RGSEAA) or a legal text?

## Consequences
- M4 gains a company-data screen and the `COMPANY_DATA_INCOMPLETE` check
  before issuing notes.
- The M4 valued delivery note depends on answer 1. Recording delivered
  quantities does not.
- M5 grows: two Supabase projects, environment separation, staging
  migrations, smoke checks and demo data.
- No code changes now: these decisions add no behaviour to Milestones 0–3.

## Alternatives considered
- **Overwriting the ordered quantity with the delivered weight:** loses
  history and contradicts ADR-0009; rejected.
- **Hard-coding supplier data or surcharge rates:** contradicts ADR-0013;
  rejected.
- **One Supabase project with schemas per environment:** shared Auth and
  keys, so not truly separate; rejected.
