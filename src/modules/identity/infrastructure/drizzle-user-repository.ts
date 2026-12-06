import { eq } from "drizzle-orm";
import type { Database } from "@/shared/infrastructure/db/client";
import { withPrivilegedTransaction, withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import type { UserRepository } from "../application/ports";
import type { AppUser, NewAppUser } from "../domain/app-user";
import { appUsers } from "./persistence/identity.schema";

export class DrizzleUserRepository implements UserRepository {
  constructor(private readonly db: Database) {}

  async findById(actor: Actor, userId: string): Promise<AppUser | null> {
    const rows = await withUserContext(this.db, actor, (tx) =>
      tx
        .select({
          id: appUsers.id,
          email: appUsers.email,
          fullName: appUsers.fullName,
          role: appUsers.role,
          status: appUsers.status,
        })
        .from(appUsers)
        .where(eq(appUsers.id, userId)),
    );
    return rows[0] ?? null;
  }

  /** Privileged: called while provisioning an account, before the user has any role. */
  async create(user: NewAppUser): Promise<void> {
    await withPrivilegedTransaction(this.db, (tx) => tx.insert(appUsers).values(user));
  }
}
