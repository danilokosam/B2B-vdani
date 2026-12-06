import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";

/** Renders an issued (or voided) delivery note as PDF, on demand, for admins only (ADR-0012). */
export async function GET(_request: Request, context: RouteContext<"/admin/albaranes/[id]/pdf">): Promise<Response> {
  const { id } = await context.params;
  const result = await getContainer().delivery.renderPdf(await getSession(), id);
  if (!result.ok) {
    const status = result.error.kind === "unauthenticated" ? 401 : result.error.kind === "forbidden" ? 403 : 404;
    return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  }
  return new Response(new Uint8Array(result.value.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${result.value.fileName}"`,
      // Customer data: never stored by shared caches or the browser.
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
