import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";

/**
 * Private: only the signed-in browser may keep it, never a shared cache.
 * Immutable for a year: an image never changes under the same id (a new
 * upload is a new id), so the browser downloads each image once and then
 * uses its copy without asking again. This saves the bucket's bandwidth.
 */
const CACHE = "private, max-age=31536000, immutable";

/**
 * Streams a product image from the private bucket after authorizing the viewer
 * (admins and active customers). Same 404 for "missing" and "not allowed"
 * when signed in, so ids reveal nothing. A browser that revalidates
 * (If-None-Match) gets 304 without the file being downloaded from storage.
 */
export async function GET(request: Request, context: RouteContext<"/imagenes/productos/[id]">): Promise<Response> {
  const { id } = await context.params;
  const result = await getContainer().catalog.getImage(await getSession(), id, { ifNoneMatch: request.headers.get("if-none-match") });
  if (!result.ok) {
    const status = result.error.kind === "unauthenticated" ? 401 : 404;
    return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  }
  const image = result.value;
  if (image.notModified) {
    return new Response(null, { status: 304, headers: { ETag: image.etag, "Cache-Control": CACHE } });
  }
  return new Response(new Uint8Array(image.bytes), {
    headers: {
      "Content-Type": image.contentType,
      ETag: image.etag,
      "Cache-Control": CACHE,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
