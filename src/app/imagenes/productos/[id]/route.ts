import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";

/**
 * Streams a product image from the private bucket after authorizing the viewer
 * (admins and active customers). Same 404 for "missing" and "not allowed"
 * when signed in, so ids reveal nothing.
 */
export async function GET(_request: Request, context: RouteContext<"/imagenes/productos/[id]">): Promise<Response> {
  const { id } = await context.params;
  const result = await getContainer().catalog.getImage(await getSession(), id);
  if (!result.ok) {
    const status = result.error.kind === "unauthenticated" ? 401 : 404;
    return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  }
  return new Response(new Uint8Array(result.value.bytes), {
    headers: {
      "Content-Type": result.value.contentType,
      // Private: only the signed-in browser may cache it, never a shared cache.
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
