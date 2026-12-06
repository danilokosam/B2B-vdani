import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import type { Session } from "@/modules/identity";
import { getContainer } from "./container";

/**
 * The current session, resolved once per request (React cache) and never
 * cached across requests, so role and status changes apply immediately.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  // Request-time only: never build the container or read the session while prerendering.
  await connection();
  return getContainer().identity.getCurrentSession();
});

/** Landing page for a signed-in user. */
export function homeFor(session: Session): "/admin/clientes" | "/cuenta" {
  return session.role === "ADMIN" ? "/admin/clientes" : "/cuenta";
}
