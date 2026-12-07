/** Public API of the notifications module: e-mails after commit, logged and retryable (ADR-0011, ADR-0022). */
export type { NotificationKind, NotificationStatus } from "./domain/notification";
export { NOTIFICATION_KINDS, NOTIFICATION_STATUSES } from "./domain/notification";
export type { CustomerContact, CustomerContacts, EmailSender, NotificationEntry, NotificationLog, OfficeDirectory } from "./application/ports";
export { makeNotifications, type CustomerNotice, type Notifications, type OrderNotice } from "./application/notifications";
export { makeCountFailedNotifications, makeListNotifications, makeRetryNotification, NOTIFICATION_PAGE_SIZE } from "./application/admin";
