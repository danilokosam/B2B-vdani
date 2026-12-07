# ADR-0031: Order statistics for the office

- **Status:** Accepted (product owner, 2026-12-07: the open points were left
  to the implementer, with one requirement: every figure must say clearly
  what it shows and what it means)
- **Date:** 2026-12-07
- **Relates to:** ADR-0008 (quantities per format), ADR-0009 (snapshots),
  ADR-0010 (order lifecycle), ADR-0019 (pricing basis pending),
  ADR-0025 (side menu, admin home), ADR-0028 (round trips),
  ADR-0030 (tours)

## Context
The owner asked for charts with the useful figures of the app, and whether
they belong on one new screen or on each existing screen.

- The existing admin screens are for working on **today**: confirm,
  prepare, deliver. Statistics look **back** over weeks and months.
- Putting charts on every screen would repeat period filters and add
  heavy queries to screens that must stay fast (ADR-0028).
- Statistics are not in the MVP list (ROADMAP). Invoicing is excluded:
  an order or a delivery note is not an invoice.
- The pricing basis for variable weight is still pending (ADR-0019), so
  delivered amounts are not final yet.

## Decision
1. **Where:**
   - one screen, **`/admin/estadisticas`** («Estadísticas»), in the
     «Gestión» group of the side menu, for the analysis;
   - **three figures** on `/admin/inicio`, each a link: orders to confirm,
     orders to deliver today, and this week's ordered amount compared with
     last week's;
   - small charts inside other screens (customer and product detail) are
     left for a later version, and only show data about what that screen
     shows.
2. **What is counted:**
   - every order except `CANCELLED` (ADR-0010);
   - the **amount is the order's net tax base** (sin IVA), taken from the
     order snapshot (ADR-0009), never from today's catalogue or prices;
   - orders are placed in time by their **requested delivery date**,
     the business day the goods leave, in ISO weeks (Monday–Sunday);
   - the wording is «importe pedido (sin IVA)», never «ventas»,
     «facturado» or «ingresos»;
   - ordered vs delivered amounts wait for the pricing-basis decision
     (ADR-0019, MILESTONE pending question 1).
3. **Quantities only per product format** (ADR-0008): a format's total is
   shown in its own unit. Formats are ranked by amount, which can be
   compared across formats; quantities are never added across formats.
4. **Period:** the last 4, 12, 26 or 52 weeks, ending with the current
   week; default 12.
   - **Orders already placed for later weeks are shown apart**
     («Ya pedido para las próximas semanas», the next 13 weeks, longer
     than the longest delivery horizon of 90 days) and never added to the
     period. Mixing them in would make the history change every time a
     customer orders ahead, and the last bars would look like growth that
     has not happened yet.
   - The **current week** is drawn lighter with a dashed border and named
     «en curso» in words, because its figure can still grow.
5. **Content of `/admin/estadisticas`:**
   - a box «Cómo se calculan estas cifras», always visible: without VAT,
     prices as at each order, every order but cancelled ones (pending
     included), by delivery week, ordered rather than delivered or invoiced;
   - totals of the period: amount, orders, average order, each with one
     line that says what it is;
   - amount per week (bars), weeks without orders shown as zero, with the
     best week in words and a table with every figure;
   - orders already placed for the next weeks (see 4);
   - top 10 product formats by amount, with quantity and orders;
   - top 10 customers by amount, with orders and last delivery date;
   - **customers to call:** active customers whose last order was
     delivered (requested date) 30 or more days ago, oldest first, up to
     20. Customers who never ordered are not listed. The 30 days is a
     display choice, not a business rule.
6. **Architecture:**
   - a read-only port `OrderStatisticsRepository` in the `orders` module,
     separate from `OrderRepository`; the Drizzle adapter aggregates in
     SQL (`GROUP BY`) in one `withUserContext` transaction, so RLS still
     applies and only small result sets leave the database;
   - pure domain functions (`domain/statistics.ts`) build the period,
     fill empty weeks and compute the change between weeks;
   - use cases check `requireAdmin` and validate the period with zod;
   - which customers are active comes from the `customers` module through
     a port (`ActiveCustomerSource`) wired in `container.ts`;
   - existing indexes cover the queries (`orders_delivery_date_status_idx`);
     no migration.
7. **Charts without a new dependency:**
   - server-rendered HTML/CSS bars in the `primary` token, so light and
     dark palettes (ADR-0026) work without extra code;
   - one series per chart, so no legend; every value is also written as
     text (or in a table), and each bar has a hover/focus label;
   - Recharts (via shadcn/ui charts) was considered and left out: it adds a
     dependency and client JavaScript for what plain bars already show.
     It can be proposed later if interactive charts are needed.
8. The screen has its `PAGE_HELP` entry and its guided tour (ADR-0030).
9. **Every block explains itself:** its description says what a bar or a
   number is, what it is compared with and what is not included. The home
   comparison says «frente a toda la semana pasada. Esta semana aún no ha
   terminado», so a drop early in the week is not read as bad news.

## Consequences
- The office sees trends without leaving the app and without a BI tool.
- Working screens stay as fast as before; the home adds one small query.
- Amounts may differ from the delivery notes when the delivered quantity
  differs from the ordered one; the screen says it shows ordered amounts.
- Upcoming orders cost one more query on the statistics screen; it runs in
  parallel with the others.
- A later version can add per-screen mini charts, delivered amounts (once
  the pricing basis is confirmed), route breakdowns and CSV export
  (PENDINGS.md).
