import { conflictError, unauthenticatedError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { Actor } from "@/shared/kernel/actor";
import type { AppUser, NewAppUser } from "../../domain/app-user";
import type { LinkedCustomer } from "../../domain/session";
import type { AuthAdminGateway, AuthSessionGateway, CustomerLinkLookup, UserRepository } from "../ports";

/** In-memory test doubles for identity ports. */
export class FakeAuthSession implements AuthSessionGateway {
  currentUser: string | null = null;
  readonly credentials = new Map<string, { password: string; userId: string }>();
  signOutCalls = 0;

  async signInWithPassword(email: string, password: string): Promise<Result<{ userId: string }, AppError>> {
    const entry = this.credentials.get(email);
    if (!entry || entry.password !== password) {
      return err(unauthenticatedError("INVALID_CREDENTIALS", "Invalid email or password"));
    }
    this.currentUser = entry.userId;
    return ok({ userId: entry.userId });
  }

  async signOut(): Promise<void> {
    this.signOutCalls += 1;
    this.currentUser = null;
  }

  async currentUserId(): Promise<string | null> {
    return this.currentUser;
  }
}

export class FakeAuthAdmin implements AuthAdminGateway {
  readonly users = new Map<string, string>(); // userId -> email
  private sequence = 0;

  async createUser(input: { email: string; password: string }): Promise<Result<{ userId: string }, AppError>> {
    if ([...this.users.values()].includes(input.email)) {
      return err(conflictError("EMAIL_ALREADY_REGISTERED", "Email already registered"));
    }
    this.sequence += 1;
    const userId = `00000000-0000-4000-8000-${String(this.sequence).padStart(12, "0")}`;
    this.users.set(userId, input.email);
    return ok({ userId });
  }

  async deleteUser(userId: string): Promise<void> {
    this.users.delete(userId);
  }
}

export class FakeUserRepository implements UserRepository {
  readonly users = new Map<string, AppUser>();
  failOnCreate = false;

  async findById(_actor: Actor, userId: string): Promise<AppUser | null> {
    return this.users.get(userId) ?? null;
  }

  async create(user: NewAppUser): Promise<void> {
    if (this.failOnCreate) throw new Error("database unavailable");
    this.users.set(user.id, { ...user, status: "ACTIVE" });
  }
}

export class FakeCustomerLinks implements CustomerLinkLookup {
  readonly links = new Map<string, LinkedCustomer>();

  async findForUser(actor: Actor): Promise<LinkedCustomer | null> {
    return this.links.get(actor.userId) ?? null;
  }
}
