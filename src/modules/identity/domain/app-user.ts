export const ROLES = ["ADMIN", "CUSTOMER"] as const;
export type Role = (typeof ROLES)[number];

export const USER_STATUSES = ["ACTIVE", "DISABLED"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

/**
 * An application user. The id is the auth provider's user id; role and status
 * live in our database (never in provider metadata the user could edit).
 */
export interface AppUser {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly role: Role;
  readonly status: UserStatus;
}

export type NewAppUser = Omit<AppUser, "status">;
