import { connection } from "next/server";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";

/** The current company logo, for admins only (it lives in the private bucket). */
export async function GET(): Promise<Response> {
  // Without a request-time API Next would prerender this handler at build time.
  await connection();
  const result = await getContainer().company.getLogo(await getSession());
  if (!result.ok) {
    const status = result.error.kind === "unauthenticated" ? 401 : 404;
    return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  }
  return new Response(new Uint8Array(result.value.bytes), {
    headers: {
      "Content-Type": result.value.contentType,
      // The key changes with every upload but the URL does not: never cache.
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
