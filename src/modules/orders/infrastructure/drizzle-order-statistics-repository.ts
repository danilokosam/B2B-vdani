import { sql } from "drizzle-orm";
import type { Database } from "@/shared/infrastructure/db/client";
import { withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import { InfrastructureError } from "@/shared/kernel/errors";
import { LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import type {
  CustomerLastOrder,
  CustomerTotal,
  DateRange,
  FormatTotal,
  OrderHighlightCounts,
  OrderStatisticsRepository,
} from "../application/ports";
import type { WeekTotal } from "../domain/statistics";

function toLocalDate(value: string): LocalDate {
  const parsed = LocalDate.parse(value);
  if (!parsed.ok) throw new InfrastructureError("Unexpected date value from the database");
  return parsed.value;
}

/** Sums of bigint columns come back as text: parse them exactly. */
const cents = (value: string | number | bigint): Money => Money.fromCents(BigInt(value));

/**
 * Read-only aggregates for ADR-0031. Everything is grouped in SQL so only a
 * few rows leave the database; RLS applies through `withUserContext`.
 * Cancelled orders never count. Names come from the newest order snapshot.
 */
export class DrizzleOrderStatisticsRepository implements OrderStatisticsRepository {
  constructor(private readonly db: Database) {}

  async weeklyTotals(actor: Actor, range: DateRange): Promise<readonly WeekTotal[]> {
    // Monday of the ISO week by date arithmetic: date_trunc would go through a
    // timestamp in the session time zone.
    const rows = (await withUserContext(this.db, actor, (tx) =>
      tx.execute(sql`
        select (o.requested_delivery_date - (extract(isodow from o.requested_delivery_date)::int - 1))::text as week_start,
               sum(o.tax_base_cents)::text as net,
               count(*)::int as order_count
        from public.orders o
        where o.status <> 'CANCELLED'
          and o.requested_delivery_date between ${range.from.toString()} and ${range.to.toString()}
        group by 1
        order by 1`),
    )) as unknown as { week_start: string; net: string; order_count: number }[];
    return rows.map((row) => ({ weekStart: toLocalDate(row.week_start), net: cents(row.net), orderCount: Number(row.order_count) }));
  }

  async topFormats(actor: Actor, range: DateRange, limit: number): Promise<readonly FormatTotal[]> {
    // Grouped by format and unit: totals never mix units (ADR-0008).
    const rows = (await withUserContext(this.db, actor, (tx) =>
      tx.execute(sql`
        select i.product_format_id as format_id,
               i.unit::text as unit,
               (array_agg(i.product_name order by o.placed_at desc, i.position))[1] as product_name,
               (array_agg(i.format_name order by o.placed_at desc, i.position))[1] as format_name,
               (array_agg(i.sku order by o.placed_at desc, i.position))[1] as sku,
               max(i.decimals)::int as decimals,
               sum(i.quantity_milli)::text as quantity_milli,
               sum(i.line_net_cents)::text as net,
               count(distinct o.id)::int as order_count
        from public.order_items i
        join public.orders o on o.id = i.order_id
        where o.status <> 'CANCELLED'
          and o.requested_delivery_date between ${range.from.toString()} and ${range.to.toString()}
        group by i.product_format_id, i.unit
        order by sum(i.line_net_cents) desc, 3, 4
        limit ${limit}`),
    )) as unknown as {
      format_id: string;
      unit: MeasurementUnit;
      product_name: string;
      format_name: string;
      sku: string;
      decimals: number;
      quantity_milli: string;
      net: string;
      order_count: number;
    }[];
    return rows.map((row) => ({
      formatId: row.format_id,
      productName: row.product_name,
      formatName: row.format_name,
      sku: row.sku,
      unit: row.unit,
      decimals: Number(row.decimals),
      quantityMilli: Number(row.quantity_milli),
      net: cents(row.net),
      orderCount: Number(row.order_count),
    }));
  }

  async topCustomers(actor: Actor, range: DateRange, limit: number): Promise<readonly CustomerTotal[]> {
    const rows = (await withUserContext(this.db, actor, (tx) =>
      tx.execute(sql`
        select o.customer_id,
               (array_agg(o.customer_business_name order by o.placed_at desc))[1] as business_name,
               sum(o.tax_base_cents)::text as net,
               count(*)::int as order_count,
               max(o.requested_delivery_date)::text as last_delivery_date
        from public.orders o
        where o.status <> 'CANCELLED'
          and o.requested_delivery_date between ${range.from.toString()} and ${range.to.toString()}
        group by o.customer_id
        order by sum(o.tax_base_cents) desc, 2
        limit ${limit}`),
    )) as unknown as { customer_id: string; business_name: string; net: string; order_count: number; last_delivery_date: string }[];
    return rows.map((row) => ({
      customerId: row.customer_id,
      businessName: row.business_name,
      net: cents(row.net),
      orderCount: Number(row.order_count),
      lastDeliveryDate: toLocalDate(row.last_delivery_date),
    }));
  }

  async customersLastOrderedBefore(
    actor: Actor,
    query: { readonly customerIds: readonly string[]; readonly onOrBefore: LocalDate; readonly limit: number },
  ): Promise<readonly CustomerLastOrder[]> {
    if (query.customerIds.length === 0) return [];
    const rows = (await withUserContext(this.db, actor, (tx) =>
      tx.execute(sql`
        select o.customer_id,
               (array_agg(o.customer_business_name order by o.placed_at desc))[1] as business_name,
               max(o.requested_delivery_date)::text as last_delivery_date
        from public.orders o
        where o.status <> 'CANCELLED'
          and o.customer_id in ${[...query.customerIds]}
        group by o.customer_id
        having max(o.requested_delivery_date) <= ${query.onOrBefore.toString()}
        order by max(o.requested_delivery_date), 2
        limit ${query.limit}`),
    )) as unknown as { customer_id: string; business_name: string; last_delivery_date: string }[];
    return rows.map((row) => ({
      customerId: row.customer_id,
      businessName: row.business_name,
      lastDeliveryDate: toLocalDate(row.last_delivery_date),
    }));
  }

  async highlightCounts(actor: Actor, date: LocalDate): Promise<OrderHighlightCounts> {
    const day = date.toString();
    const rows = (await withUserContext(this.db, actor, (tx) =>
      tx.execute(sql`
        select count(*) filter (where o.status = 'PENDING')::int as pending,
               count(*) filter (where o.requested_delivery_date = ${day} and o.status <> 'CANCELLED')::int as for_date
        from public.orders o
        where o.status = 'PENDING' or o.requested_delivery_date = ${day}`),
    )) as unknown as { pending: number; for_date: number }[];
    const row = rows[0];
    return { pending: Number(row?.pending ?? 0), forDate: Number(row?.for_date ?? 0) };
  }
}
