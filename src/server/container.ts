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
  issuingIdentity,
  makeGetCompanyLogo,
  makeGetCompanySettings,
  makeGetPriceDisplayMode,
  makeRemoveCompanyLogo,
  makeUpdateCompanySettings,
  makeUploadCompanyLogo,
} from "@/modules/company";
import { DrizzleCompanySettingsRepository } from "@/modules/company/infrastructure/drizzle-company-settings-repository";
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
  makeAssignCustomerRoute,
  makeCreateDeliveryNoteDraft,
  makeCreateRoute,
  makeDiscardDeliveryNoteDraft,
  makeGetCustomerRoute,
  makeGetDeliveryNote,
  makeGetOrderDeliveryNotes,
  makeGetRouteSheet,
  makeIssueDeliveryNote,
  makeListRoutes,
  makeRenderDeliveryNotePdf,
  makeSaveDeliveryNoteDraft,
  makeUpdateRoute,
  makeVoidDeliveryNote,
  type CompanyDocumentSource,
  type DeliveryOrderSource,
} from "@/modules/delivery";
import { DrizzleDeliveryNoteRepository } from "@/modules/delivery/infrastructure/drizzle-delivery-note-repository";
import { DrizzleRouteRepository } from "@/modules/delivery/infrastructure/drizzle-route-repository";
import { ReactPdfDeliveryNoteRenderer } from "@/modules/delivery/infrastructure/pdf/react-pdf-delivery-note-renderer";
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
import {
  makeAddBlackoutDate,
  makeAddToCart,
  makeCancelMyOrder,
  makeChangeOrderStatus,
  makeGetCart,
  makeGetCheckout,
  makeGetConsolidation,
  makeGetDeliverySettings,
  makeGetMyOrder,
  makeGetOrderForAdmin,
  makeGetOrderHighlights,
  makeGetOrderStatistics,
  makeListCustomerOrders,
  makeListMyOrders,
  makeListOrders,
  makePlaceOrder,
  makeRemoveBlackoutDate,
  makeRemoveCartLine,
  makeRepeatOrder,
  makeUpdateCartLine,
  makeUpdateDeliverySettings,
  type ActiveCustomerSource,
  type OrderableFormatSource,
  type OrderingCustomerSource,
  type OrderingPriceSource,
  type RouteCustomerSource,
} from "@/modules/orders";
import { DrizzleCartRepository } from "@/modules/orders/infrastructure/drizzle-cart-repository";
import { DrizzleDeliverySettingsRepository } from "@/modules/orders/infrastructure/drizzle-delivery-settings-repository";
import {
  makeCountFailedNotifications,
  makeListNotifications,
  makeNotifications,
  makeRetryNotification,
  type CustomerContacts,
  type EmailSender,
  type OfficeDirectory,
} from "@/modules/notifications";
import { DrizzleNotificationLog } from "@/modules/notifications/infrastructure/drizzle-notification-log";
import { RedirectingEmailSender, ResendEmailSender } from "@/modules/notifications/infrastructure/resend-email-sender";
import { DrizzleOrderRepository } from "@/modules/orders/infrastructure/drizzle-order-repository";
import { DrizzleOrderStatisticsRepository } from "@/modules/orders/infrastructure/drizzle-order-statistics-repository";
import { getServerEnv } from "@/shared/config/env.server";
import { createDatabase, type Database } from "@/shared/infrastructure/db/client";
import { pingDatabase } from "@/shared/infrastructure/db/health";
import { systemClock, type Clock } from "@/shared/kernel/clock";

/**
 * Composition root (see ADR-0005).
 *
 * The only place where concrete adapters are chosen and wired into use cases.
 * Routes and Server Actions obtain use cases from here; they never construct
 * adapters themselves. Cross-module ports (account provisioning, customer
 * links, price-list lookup) are connected here so modules stay decoupled.
 */
/** Private Storage bucket for product images and the company logo under company/ (declared in supabase/config.jsonc). */
const PRODUCT_IMAGES_BUCKET = "product-images";

export interface ContainerOptions {
  /** Defaults to the system clock; the demo seed simulates past days with its own. */
  readonly clock?: Clock;
  /** False for the demo seed: simulated history must not send real e-mails. Defaults to true. */
  readonly sendNotifications?: boolean;
}

function buildContainer(options: ContainerOptions = {}) {
  const env = getServerEnv();
  const clock: Clock = options.clock ?? systemClock;
  // One pool per server instance; serverless instances each hold a small pool.
  const database = createDatabase({ url: env.DATABASE_URL, maxConnections: env.DATABASE_POOL_MAX });
  const db: Database = database.db;

  // Adapters
  const users = new DrizzleUserRepository(db);
  const customerRepository = new DrizzleCustomerRepository(db);
  const priceListRepository = new DrizzlePriceListRepository(db);
  const priceRepository = new DrizzlePriceRepository(db);
  const catalogRepository = new DrizzleCatalogRepository(db);
  const cartRepository = new DrizzleCartRepository(db);
  const orderRepository = new DrizzleOrderRepository(db);
  const orderStatistics = new DrizzleOrderStatisticsRepository(db);
  const deliverySettingsRepository = new DrizzleDeliverySettingsRepository(db);
  const companyRepository = new DrizzleCompanySettingsRepository(db);
  const routeRepository = new DrizzleRouteRepository(db);
  const deliveryNoteRepository = new DrizzleDeliveryNoteRepository(db);
  const imageStorage = new SupabaseFileStorage({ url: env.SUPABASE_URL, secretKey: env.SUPABASE_SECRET_KEY, bucket: PRODUCT_IMAGES_BUCKET });
  const authSession = new SupabaseAuthSession({ url: env.SUPABASE_URL, publishableKey: env.SUPABASE_PUBLISHABLE_KEY });
  const authAdmin = new SupabaseAuthAdmin({ url: env.SUPABASE_URL, secretKey: env.SUPABASE_SECRET_KEY });
  const notificationLog = new DrizzleNotificationLog(db);

  // Notifications (ADR-0011, ADR-0022): sent only when both the key and the address are configured.
  let emailSender: EmailSender | null =
    options.sendNotifications !== false && env.RESEND_API_KEY && env.EMAIL_FROM
      ? new ResendEmailSender({ apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM })
      : null;
  if (emailSender && env.EMAIL_REDIRECT_TO) emailSender = new RedirectingEmailSender(emailSender, env.EMAIL_REDIRECT_TO);
  const office: OfficeDirectory = { get: () => companyRepository.notificationContact() };
  const customerContacts: CustomerContacts = {
    find: async (actor, customerId) => {
      const customer = await customerRepository.findById(actor, customerId);
      return customer ? { email: customer.email, contactName: customer.contactName, businessName: customer.businessName } : null;
    },
  };
  const deliveryDeps = { log: notificationLog, sender: emailSender, office, clock, appUrl: env.APP_URL };
  const notifications = makeNotifications({ ...deliveryDeps, contacts: customerContacts });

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
  const customerDeps = { customers: customerRepository, priceLists, clock, notifier: notifications };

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

  // Cross-module ports for orders (ADR-0017)
  const orderableFormats: OrderableFormatSource = {
    findOrderableFormats: (actor, formatIds) => catalogRepository.findOrderableFormats(actor, formatIds),
  };
  const orderingPrices: OrderingPriceSource = {
    netPricesForCurrentCustomer: (actor, formatIds) => priceRepository.netPricesForCurrentCustomer(actor, formatIds),
  };
  const orderingCustomers: OrderingCustomerSource = {
    findForOrdering: async (actor, customerId) => {
      const customer = await customerRepository.findById(actor, customerId);
      if (!customer || customer.status !== "ACTIVE") return null;
      const address = customer.deliveryAddress;
      return {
        id: customer.id,
        businessName: customer.businessName,
        taxId: customer.taxId,
        priceListId: customer.priceListId,
        deliveryAddress: {
          addressLine: address.line,
          city: address.city,
          postalCode: address.postalCode,
          province: address.province,
          instructions: address.instructions,
        },
      };
    },
  };
  const cartDeps = { carts: cartRepository, formats: orderableFormats, prices: orderingPrices };
  const timeZone = env.BUSINESS_TIMEZONE;
  const checkoutDeps = {
    ...cartDeps,
    settings: deliverySettingsRepository,
    customers: orderingCustomers,
    orders: orderRepository,
    clock,
    timeZone,
    notifier: notifications,
  };
  const settingsDeps = { settings: deliverySettingsRepository, clock, timeZone };
  // Cross-module port for order statistics (ADR-0031)
  const activeCustomers: ActiveCustomerSource = { activeCustomerIds: (actor) => customerRepository.activeIds(actor) };
  const statisticsDeps = { statistics: orderStatistics, clock, timeZone };

  // Cross-module ports for administration and delivery (ADR-0020)
  const routeCustomers: RouteCustomerSource = { customerIdsOfRoute: (actor, routeId) => routeRepository.customerIdsOfRoute(actor, routeId) };
  const deliveryOrders: DeliveryOrderSource = {
    findOrder: (actor, orderId) => orderRepository.findById(actor, orderId),
    listForDate: (actor, date) => orderRepository.listForDeliveryDate(actor, date),
  };
  const companyDocuments: CompanyDocumentSource = {
    documentSettings: async (actor) => {
      const settings = await companyRepository.get(actor);
      return { supplier: issuingIdentity(settings), defaultValued: settings.defaultDeliveryNoteValued };
    },
  };
  const noteDeps = {
    orders: deliveryOrders,
    company: companyDocuments,
    routes: routeRepository,
    notes: deliveryNoteRepository,
    renderer: new ReactPdfDeliveryNoteRenderer(timeZone),
    storage: imageStorage,
    clock,
    timeZone,
  };
  const companyDeps = { repo: companyRepository };

  return {
    clock,
    close: () => database.close(),
    health: { database: () => pingDatabase(db) },
    identity: {
      getCurrentSession,
      signIn: makeSignIn({ auth: authSession, getCurrentSession }),
      signOut: makeSignOut({ auth: authSession }),
      provisionUserAccount,
    },
    customers: {
      register: makeRegisterCustomer({ customers: customerRepository, accounts, notifier: notifications }),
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
    orders: {
      getCart: makeGetCart(cartDeps),
      addToCart: makeAddToCart(cartDeps),
      updateCartLine: makeUpdateCartLine(cartDeps),
      removeCartLine: makeRemoveCartLine(cartDeps),
      getCheckout: makeGetCheckout(checkoutDeps),
      placeOrder: makePlaceOrder(checkoutDeps),
      listMyOrders: makeListMyOrders({ orders: orderRepository }),
      getMyOrder: makeGetMyOrder({ orders: orderRepository }),
      cancelMyOrder: makeCancelMyOrder({ orders: orderRepository, clock }),
      repeatOrder: makeRepeatOrder({ orders: orderRepository, ...cartDeps }),
      changeStatus: makeChangeOrderStatus({ orders: orderRepository, clock, notifier: notifications }),
      listCustomerOrders: makeListCustomerOrders({ orders: orderRepository }),
      getDeliverySettings: makeGetDeliverySettings(settingsDeps),
      updateDeliverySettings: makeUpdateDeliverySettings(settingsDeps),
      addBlackoutDate: makeAddBlackoutDate(settingsDeps),
      removeBlackoutDate: makeRemoveBlackoutDate(settingsDeps),
      list: makeListOrders({ orders: orderRepository, routes: routeCustomers }),
      getForAdmin: makeGetOrderForAdmin({ orders: orderRepository }),
      getConsolidation: makeGetConsolidation({ orders: orderRepository, clock, timeZone }),
      getStatistics: makeGetOrderStatistics({ ...statisticsDeps, customers: activeCustomers }),
      getHighlights: makeGetOrderHighlights(statisticsDeps),
    },
    company: {
      getSettings: makeGetCompanySettings(companyDeps),
      updateSettings: makeUpdateCompanySettings(companyDeps),
      uploadLogo: makeUploadCompanyLogo({ ...companyDeps, storage: imageStorage, newId: randomUUID }),
      removeLogo: makeRemoveCompanyLogo(companyDeps),
      getLogo: makeGetCompanyLogo({ ...companyDeps, storage: imageStorage }),
      getPriceDisplayMode: makeGetPriceDisplayMode(companyDeps),
    },
    delivery: {
      listRoutes: makeListRoutes({ routes: routeRepository }),
      createRoute: makeCreateRoute({ routes: routeRepository }),
      updateRoute: makeUpdateRoute({ routes: routeRepository }),
      getCustomerRoute: makeGetCustomerRoute({ routes: routeRepository }),
      assignCustomerRoute: makeAssignCustomerRoute({ routes: routeRepository }),
      getRouteSheet: makeGetRouteSheet({ orders: deliveryOrders, routes: routeRepository, clock, timeZone }),
      getOrderNotes: makeGetOrderDeliveryNotes(noteDeps),
      getNote: makeGetDeliveryNote(noteDeps),
      createDraft: makeCreateDeliveryNoteDraft(noteDeps),
      saveDraft: makeSaveDeliveryNoteDraft(noteDeps),
      discardDraft: makeDiscardDeliveryNoteDraft(noteDeps),
      issue: makeIssueDeliveryNote(noteDeps),
      void: makeVoidDeliveryNote(noteDeps),
      renderPdf: makeRenderDeliveryNotePdf(noteDeps),
    },
    notifications: {
      list: makeListNotifications({ log: notificationLog }),
      countFailed: makeCountFailedNotifications({ log: notificationLog }),
      retry: makeRetryNotification(deliveryDeps),
      /** Whether e-mails are actually sent here (for the admin page). */
      sendingEnabled: emailSender !== null,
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

/** A separate instance for scripts (demo seed); the application always uses getContainer. */
export function createContainer(options: ContainerOptions): Container {
  return buildContainer(options);
}

