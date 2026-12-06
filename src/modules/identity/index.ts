/** Public API of the identity module (authentication, roles, sessions). */
export type { AppUser, NewAppUser, Role, UserStatus } from "./domain/app-user";
export { ROLES } from "./domain/app-user";
export type { LinkedCustomer, LinkedCustomerStatus, Session } from "./domain/session";
export type { AdminActor, CustomerActor } from "./domain/authorization";
export { requireActiveCustomer, requireAdmin, requireCustomer } from "./domain/authorization";
export type { AuthAdminGateway, AuthSessionGateway, CustomerLinkLookup, UserRepository } from "./application/ports";
export { makeGetCurrentSession, type GetCurrentSession } from "./application/get-current-session";
export { makeSignIn, makeSignOut } from "./application/sign-in";
export {
  makeProvisionUserAccount,
  makeRemoveUserAccount,
  type ProvisionUserAccount,
  type ProvisionUserAccountInput,
} from "./application/provision-user-account";
