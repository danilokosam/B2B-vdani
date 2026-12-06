import { beforeEach, describe, expect, it } from "vitest";
import { makeGetCurrentSession } from "./get-current-session";
import { makeSignIn } from "./sign-in";
import { FakeAuthSession, FakeCustomerLinks, FakeUserRepository } from "./testing/fakes";

const ADMIN_ID = "00000000-0000-4000-8000-0000000000ad";
const CUSTOMER_USER_ID = "00000000-0000-4000-8000-000000000c01";

let auth: FakeAuthSession;
let users: FakeUserRepository;
let links: FakeCustomerLinks;

beforeEach(() => {
  auth = new FakeAuthSession();
  users = new FakeUserRepository();
  links = new FakeCustomerLinks();
  users.users.set(ADMIN_ID, { id: ADMIN_ID, email: "admin@example.com", fullName: "Admin", role: "ADMIN", status: "ACTIVE" });
  users.users.set(CUSTOMER_USER_ID, {
    id: CUSTOMER_USER_ID,
    email: "ana@elfogon.es",
    fullName: "Ana",
    role: "CUSTOMER",
    status: "ACTIVE",
  });
  links.links.set(CUSTOMER_USER_ID, { id: "00000000-0000-4000-8000-00000000cc01", status: "ACTIVE", businessName: "El Fogón" });
  auth.credentials.set("admin@example.com", { password: "correct-password", userId: ADMIN_ID });
  auth.credentials.set("ana@elfogon.es", { password: "correct-password", userId: CUSTOMER_USER_ID });
});

describe("getCurrentSession", () => {
  const getSession = () => makeGetCurrentSession({ auth, users, customerLinks: links })();

  it("returns null for anonymous visitors", async () => {
    expect(await getSession()).toBeNull();
  });

  it("builds an admin session from our own user record", async () => {
    auth.currentUser = ADMIN_ID;
    expect(await getSession()).toEqual({
      userId: ADMIN_ID,
      email: "admin@example.com",
      fullName: "Admin",
      role: "ADMIN",
      customer: null,
    });
  });

  it("includes the linked customer for customer users", async () => {
    auth.currentUser = CUSTOMER_USER_ID;
    const session = await getSession();
    expect(session?.role).toBe("CUSTOMER");
    expect(session?.customer).toEqual({ id: "00000000-0000-4000-8000-00000000cc01", status: "ACTIVE", businessName: "El Fogón" });
  });

  it("returns null when the auth user has no application user", async () => {
    auth.currentUser = "00000000-0000-4000-8000-00000000dead";
    expect(await getSession()).toBeNull();
  });

  it("returns null for disabled users even with a valid auth session", async () => {
    auth.currentUser = ADMIN_ID;
    users.users.set(ADMIN_ID, { ...users.users.get(ADMIN_ID)!, status: "DISABLED" });
    expect(await getSession()).toBeNull();
  });
});

describe("signIn", () => {
  const signIn = (input: unknown) => {
    const getCurrentSession = makeGetCurrentSession({ auth, users, customerLinks: links });
    return makeSignIn({ auth, getCurrentSession })(input);
  };

  it("signs in and returns the session", async () => {
    const result = await signIn({ email: "  Ana@ElFogon.es ", password: "correct-password" });
    expect(result.ok && result.value.role).toBe("CUSTOMER");
  });

  it("validates input before calling the provider", async () => {
    const result = await signIn({ email: "not-an-email", password: "" });
    expect(!result.ok && result.error.code).toBe("INVALID_INPUT");
    expect(auth.currentUser).toBeNull();
  });

  it("returns a generic error for wrong credentials", async () => {
    const result = await signIn({ email: "ana@elfogon.es", password: "wrong-password" });
    expect(!result.ok && result.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("signs a disabled user out again and reports the account as disabled", async () => {
    users.users.set(CUSTOMER_USER_ID, { ...users.users.get(CUSTOMER_USER_ID)!, status: "DISABLED" });
    const result = await signIn({ email: "ana@elfogon.es", password: "correct-password" });
    expect(!result.ok && result.error.code).toBe("ACCOUNT_DISABLED");
    expect(auth.signOutCalls).toBe(1);
    expect(auth.currentUser).toBeNull();
  });
});
