import type { Session } from "../domain/session";
import type { AuthSessionGateway, CustomerLinkLookup, UserRepository } from "./ports";

export type GetCurrentSession = () => Promise<Session | null>;

/**
 * Resolves the session for the current request. The auth provider only proves
 * identity; role, status and customer link always come from our database, so
 * a disabled user or a role change takes effect immediately.
 */
export function makeGetCurrentSession(deps: {
  auth: AuthSessionGateway;
  users: UserRepository;
  customerLinks: CustomerLinkLookup;
}): GetCurrentSession {
  return async () => {
    const userId = await deps.auth.currentUserId();
    if (!userId) return null;

    const actor = { userId };
    const user = await deps.users.findById(actor, userId);
    if (!user || user.status !== "ACTIVE") return null;

    const customer = user.role === "CUSTOMER" ? await deps.customerLinks.findForUser(actor) : null;
    return { userId, email: user.email, fullName: user.fullName, role: user.role, customer };
  };
}
