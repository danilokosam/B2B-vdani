import { connection } from "next/server";
import { getContainer } from "@/server/container";

/**
 * Public health check for smoke checks and uptime monitors: says only whether
 * the app can reach its database. No version, no details, never cached.
 */
export async function GET(): Promise<Response> {
  await connection();
  const healthy = await getContainer().health.database();
  return Response.json({ status: healthy ? "ok" : "unavailable" }, { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
