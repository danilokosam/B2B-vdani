/** Public API of the customers module (registration, approval, profiles). */
export type {
  BusinessType,
  Customer,
  CustomerStatus,
  DeliveryAddress,
  PostalAddress,
} from "./domain/customer";
export { BUSINESS_TYPES, CUSTOMER_STATUSES } from "./domain/customer";
export type {
  AccountProvisioner,
  CustomerLink,
  CustomerListPage,
  CustomerRepository,
  CustomerSummary,
  PriceListDirectory,
} from "./application/ports";
export { makeRegisterCustomer } from "./application/register-customer";
export { CUSTOMER_PAGE_SIZE, makeGetCustomerForAdmin, makeListCustomers } from "./application/admin-queries";
export {
  makeApproveCustomer,
  makeDeactivateCustomer,
  makeReactivateCustomer,
  makeRejectCustomer,
} from "./application/change-customer-status";
export { makeUpdateCustomerByAdmin } from "./application/update-customer-by-admin";
export { makeGetMyCustomerProfile, makeUpdateMyCustomerProfile, type CustomerProfile } from "./application/my-profile";
