import type { AppError } from "@/shared/kernel/errors";
import { ok, type Result } from "@/shared/kernel/result";
import type { Role } from "../domain/app-user";
import type { AuthAdminGateway, UserRepository } from "./ports";

export interface ProvisionUserAccountInput {
  readonly email: string;
  readonly password: string;
  readonly fullName: string;
  readonly role: Role;
}

export type ProvisionUserAccount = (input: ProvisionUserAccountInput) => Promise<Result<{ userId: string }, AppError>>;

/**
 * Creates the auth identity and our application user. The two live in
 * different systems, so if the second step fails the first is undone
 * (compensation) instead of leaving an orphan login. Input must already be
 * validated by the calling use case.
 */
export function makeProvisionUserAccount(deps: { authAdmin: AuthAdminGateway; users: UserRepository }): ProvisionUserAccount {
  return async (input) => {
    const created = await deps.authAdmin.createUser({ email: input.email, password: input.password });
    if (!created.ok) return created;

    const { userId } = created.value;
    try {
      await deps.users.create({ id: userId, email: input.email, fullName: input.fullName, role: input.role });
    } catch (error) {
      await deps.authAdmin.deleteUser(userId);
      throw error;
    }
    return ok({ userId });
  };
}

export function makeRemoveUserAccount(deps: { authAdmin: AuthAdminGateway }) {
  // Application user rows are removed by ON DELETE CASCADE from the auth user.
  return (userId: string) => deps.authAdmin.deleteUser(userId);
}
