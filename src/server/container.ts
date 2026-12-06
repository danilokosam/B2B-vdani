import "server-only";
import {
  makeApproveCustomer,
  makeDeactivateCustomer,
  makeGetCustomerForAdmin,
  makeGetMyCustomerProfile,
  makeListCustomers,
  makeReactivateCustomer,
  makeRegisterCustomer,
  makeRejectCustomer,
  makeUpdateCustomerByAdmin,
  makeUpdateMyCustomerProfile,
  type AccountProvisioner,
  type PriceListDirectory,
} from "@/modules/customers";
import { DrizzleCustomerRepository } from "@/modules/customers/infrastructure/drizzle-customer-repository";
import {
  makeGetCurrentSession,
  makeProvisionUserAccount,
  makeRemoveUserAccount,
  makeSignIn,
  makeSignOut,
  type CustomerLinkLookup,
} from "@/modules/identity";
import { DrizzleUserRepository } from "@/modules/identity/infrastructure/drizzle-user-repository";
import { SupabaseAuthAdmin } from "@/modules/identity/infrastructure/supabase/supabase-auth-admin";
import { SupabaseAuthSession } from "@/modules/identity/infrastructure/supabase/supabase-auth-session";
import { makeListPriceLists } from "@/modules/pricing";
import { DrizzlePriceListRepository } from "@/modules/pricing/infrastructure/drizzle-price-list-repository";
import { getServerEnv } from "@/shared/config/env.server";
import { createDatabase, type Database } from "@/shared/infrastructure/db/client";
import { systemClock, type Clock } from "@/shared/kernel/clock";

/**
 * Composition root (see ADR-0005).
 *
 * The only place where concrete adapters are chosen and wired into use cases.
 * Routes and Server Actions obtain use cases from here; they never construct
 * adapters themselves. Cross-module ports (account provisioning, customer
 * links, price-list lookup) are connected here so modules stay decoupled.
 */
function buildContainer() {
  const env = getServerEnv();
  const clock: Clock = systemClock;
  // One pool per server instance; serverless instances each hold a small pool.
  const database = createDatabase({ url: env.DATABASE_URL, maxConnections: env.DATABASE_POOL_MAX });
  const db: Database = database.db;

  // Adapters
  const users = new DrizzleUserRepository(db);
  const customerRepository = new DrizzleCustomerRepository(db);
  const priceListRepository = new DrizzlePriceListRepository(db);
  const authSession = new SupabaseAuthSession({ url: env.SUPABASE_URL, publishableKey: env.SUPABASE_PUBLISHABLE_KEY });
  const authAdmin = new SupabaseAuthAdmin({ url: env.SUPABASE_URL, secretKey: env.SUPABASE_SECRET_KEY });

  // Identity
  const customerLinks: CustomerLinkLookup = { findForUser: (actor) => customerRepository.findLinkForUser(actor) };
  const getCurrentSession = makeGetCurrentSession({ auth: authSession, users, customerLinks });
  const provisionUserAccount = makeProvisionUserAccount({ authAdmin, users });

  // Cross-module ports for customers
  const accounts: AccountProvisioner = {
    provisionCustomerAccount: (input) => provisionUserAccount({ ...input, role: "CUSTOMER" }),
    removeAccount: makeRemoveUserAccount({ authAdmin }),
  };
  const priceLists: PriceListDirectory = { exists: (actor, id) => priceListRepository.exists(actor, id) };
  const customerDeps = { customers: customerRepository, priceLists, clock };

  return {
    clock,
    close: () => database.close(),
    identity: {
      getCurrentSession,
      signIn: makeSignIn({ auth: authSession, getCurrentSession }),
      signOut: makeSignOut({ auth: authSession }),
      provisionUserAccount,
    },
    customers: {
      register: makeRegisterCustomer({ customers: customerRepository, accounts }),
      list: makeListCustomers(customerDeps),
      getForAdmin: makeGetCustomerForAdmin(customerDeps),
      approve: makeApproveCustomer(customerDeps),
      reject: makeRejectCustomer(customerDeps),
      deactivate: makeDeactivateCustomer(customerDeps),
      reactivate: makeReactivateCustomer(customerDeps),
      updateByAdmin: makeUpdateCustomerByAdmin(customerDeps),
      getMyProfile: makeGetMyCustomerProfile(customerDeps),
      updateMyProfile: makeUpdateMyCustomerProfile(customerDeps),
    },
    pricing: {
      listPriceLists: makeListPriceLists({ priceLists: priceListRepository }),
    },
  };
}

export type Container = ReturnType<typeof buildContainer>;

let container: Container | undefined;

export function getContainer(): Container {
  container ??= buildContainer();
  return container;
}

