import "server-only";
import { redirect } from "next/navigation";
import type { Session } from "@/modules/identity";
import { getSession } from "@/server/session";

/**
 * Navigation guards for pages. They only decide where to send the user; the
 * use cases authorize every operation again on the server.
 */
export async function requireCustomerPage(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/acceso");
  if (session.role !== "CUSTOMER" || !session.customer) redirect("/admin/clientes");
  return session;
}

export async function requireAdminPage(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/acceso");
  if (session.role !== "ADMIN") redirect("/cuenta");
  return session;
}

/** Catalog pages: only ACTIVE customers; anyone else goes to their status page. */
export async function requireActiveCustomerPage(): Promise<Session> {
  const session = await requireCustomerPage();
  if (session.customer?.status !== "ACTIVE") redirect("/cuenta");
  return session;
}
