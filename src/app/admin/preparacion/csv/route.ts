import { UNIT_SHORT } from "@/modules/catalog/presentation/labels";
import { consolidationCsv } from "@/modules/orders/presentation/admin/consolidation-csv";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";

/** The preparation sheet as a CSV download, for admins only. */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const result = await getContainer().orders.getConsolidation(await getSession(), {
    date: params.get("fecha") ?? undefined,
    includePending: params.get("pendientes") === "on" ? "on" : undefined,
  });
  if (!result.ok) {
    const status = result.error.kind === "unauthenticated" ? 401 : result.error.kind === "forbidden" ? 403 : 400;
    return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  }
  return new Response(consolidationCsv(result.value, UNIT_SHORT), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="preparacion-${result.value.date.toString()}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
