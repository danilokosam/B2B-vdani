import "server-only";
import { randomUUID } from "node:crypto";
import {
  makeArchiveFormat,
  makeArchiveProduct,
  makeBrowseCatalog,
  makeCreateFormat,
  makeCreateProduct,
  makeDeleteProductImage,
  makeGetCatalogProduct,
  makeGetProduct,
  makeGetProductImage,
  makeListProducts,
  makeRestoreFormat,
  makeRestoreProduct,
  makeUpdateFormat,
  makeUpdateProduct,
  makeUploadProductImage,
  type CustomerPriceSource,
} from "@/modules/catalog";
import { DrizzleCatalogRepository } from "@/modules/catalog/infrastructure/drizzle-catalog-repository";
import { SupabaseFileStorage } from "@/modules/catalog/infrastructure/supabase-file-storage";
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
import {
  makeArchivePriceList,
  makeCreatePriceList,
  makeGetPriceList,
  makeGetPriceListPrices,
  makeListPriceLists,
  makeListPriceListsForAdmin,
  makeRestorePriceList,
  makeSavePriceListPrices,
  makeUpdatePriceList,
  type PriceableFormatSource,
  type PriceListUsage,
} from "@/modules/pricing";
import { DrizzlePriceListRepository } from "@/modules/pricing/infrastructure/drizzle-price-list-repository";
import { DrizzlePriceRepository } from "@/modules/pricing/infrastructure/drizzle-price-repository";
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
/** Private Storage bucket for product images (declared in supabase/config.jsonc). */
const PRODUCT_IMAGES_BUCKET = "product-images";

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
  const priceRepository = new DrizzlePriceRepository(db);
  const catalogRepository = new DrizzleCatalogRepository(db);
  const imageStorage = new SupabaseFileStorage({ url: env.SUPABASE_URL, secretKey: env.SUPABASE_SECRET_KEY, bucket: PRODUCT_IMAGES_BUCKET });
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

  // Cross-module ports for catalog and pricing
  const customerPrices: CustomerPriceSource = {
    netPricesForCurrentCustomer: (actor, formatIds) => priceRepository.netPricesForCurrentCustomer(actor, formatIds),
  };
  const priceableFormats: PriceableFormatSource = { listPriceableFormats: (actor) => catalogRepository.listPriceableFormats(actor) };
  const priceListUsage: PriceListUsage = { assignedCustomerCounts: (actor) => customerRepository.countByPriceList(actor) };
  const catalogDeps = { catalog: catalogRepository, clock };
  const imageDeps = { catalog: catalogRepository, storage: imageStorage };
  const priceListDeps = { priceLists: priceListRepository, usage: priceListUsage, clock };
  const priceDeps = { priceLists: priceListRepository, prices: priceRepository, formats: priceableFormats };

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
    catalog: {
      listProducts: makeListProducts(catalogDeps),
      getProduct: makeGetProduct(catalogDeps),
      createProduct: makeCreateProduct(catalogDeps),
      updateProduct: makeUpdateProduct(catalogDeps),
      archiveProduct: makeArchiveProduct(catalogDeps),
      restoreProduct: makeRestoreProduct(catalogDeps),
      createFormat: makeCreateFormat(catalogDeps),
      updateFormat: makeUpdateFormat(catalogDeps),
      archiveFormat: makeArchiveFormat(catalogDeps),
      restoreFormat: makeRestoreFormat(catalogDeps),
      uploadImage: makeUploadProductImage({ ...imageDeps, newId: randomUUID }),
      deleteImage: makeDeleteProductImage(imageDeps),
      getImage: makeGetProductImage(imageDeps),
      browse: makeBrowseCatalog({ catalog: catalogRepository, prices: customerPrices }),
      getCatalogProduct: makeGetCatalogProduct({ catalog: catalogRepository, prices: customerPrices }),
    },
    pricing: {
      listPriceLists: makeListPriceLists({ priceLists: priceListRepository }),
      listForAdmin: makeListPriceListsForAdmin(priceListDeps),
      getPriceList: makeGetPriceList(priceListDeps),
      createPriceList: makeCreatePriceList(priceListDeps),
      updatePriceList: makeUpdatePriceList(priceListDeps),
      archivePriceList: makeArchivePriceList(priceListDeps),
      restorePriceList: makeRestorePriceList(priceListDeps),
      getPrices: makeGetPriceListPrices(priceDeps),
      savePrices: makeSavePriceListPrices(priceDeps),
    },
  };
}

export type Container = ReturnType<typeof buildContainer>;

let container: Container | undefined;

export function getContainer(): Container {
  container ??= buildContainer();
  return container;
}

