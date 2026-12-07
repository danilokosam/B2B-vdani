import { readFile } from "node:fs/promises";
import path from "node:path";
import { getSession } from "@/server/session";
import { renderManualPdf } from "@/shared/ui/manual/manual-pdf";
import { manualById } from "../../_components/page-manuals";

const noContent = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/**
 * A page manual as a PDF download (ADR-0034), for signed-in users; the
 * administration manual only for admins, as it describes their screens.
 * The screenshots ship with the function (outputFileTracingIncludes).
 */
export async function GET(_request: Request, context: RouteContext<"/manuales/[id]">): Promise<Response> {
  const { id } = await context.params;
  const manual = manualById(id);
  if (!manual) return noContent(404);
  const session = await getSession();
  if (!session) return noContent(401);
  if (manual.audience === "ADMIN" && session.role !== "ADMIN") return noContent(404);

  const bytes = await renderManualPdf(manual, (src) => readFile(path.join(process.cwd(), "public", src)));
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="manual-${manual.id}.pdf"`,
      // Only for signed-in users: never kept by shared caches.
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
