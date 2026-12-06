import type { Actor } from "@/shared/kernel/actor";
import type { AppError } from "@/shared/kernel/errors";
import type { Result } from "@/shared/kernel/result";
import type { AppUser, NewAppUser } from "../domain/app-user";
import type { LinkedCustomer } from "../domain/session";

/** Per-request authentication (cookie session). Implemented with Supabase Auth. */
export interface AuthSessionGateway {
  signInWithPassword(email: string, password: string): Promise<Result<{ userId: string }, AppError>>;
  signOut(): Promise<void>;
  /** Verified id of the signed-in user, or null. */
  currentUserId(): Promise<string | null>;
}

/** Privileged account management. Implemented with the Supabase Auth admin API. */
export interface AuthAdminGateway {
  createUser(input: { email: string; password: string }): Promise<Result<{ userId: string }, AppError>>;
  deleteUser(userId: string): Promise<void>;
}

export interface UserRepository {
  findById(actor: Actor, userId: string): Promise<AppUser | null>;
  /** System operation (no user context yet): runs with privileged access. */
  create(user: NewAppUser): Promise<void>;
}

/** Provided by the customers module through the composition root. */
export interface CustomerLinkLookup {
  findForUser(actor: Actor): Promise<LinkedCustomer | null>;
}
