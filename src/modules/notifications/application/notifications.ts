import type { Actor } from "@/shared/kernel/actor";
import { OFFICE_KINDS, SKIP_REASONS, type NotificationKind, type NotificationPayload } from "../domain/notification";
import { attempt, type DeliveryDeps } from "./delivery";
import type { CustomerContacts } from "./ports";

export interface NotificationsDeps extends DeliveryDeps {
  readonly contacts: CustomerContacts;
  /** Operational signal without personal data (event name only). Defaults to console.error. */
  readonly report?: (event: string) => void;
}

/** A registration or account decision; the customers module sends this shape. */
export interface CustomerNotice {
  readonly customerId: string;
  readonly businessName: string;
  readonly contactName: string;
  readonly email: string;
  readonly city: string;
}

/** An order event; the orders module sends this shape. Amounts are exact decimal strings. */
export interface OrderNotice {
  readonly orderId: string;
  readonly orderNumber: string;
  readonly customerId: string;
  readonly businessName: string;
  /** ISO date. */
  readonly deliveryDate: string;
  readonly total: string;
}

export type NotifiedOrderStatus = "CONFIRMED" | "CANCELLED" | "IN_DELIVERY";

const STATUS_KINDS: Record<NotifiedOrderStatus, NotificationKind> = {
  CONFIRMED: "ORDER_CONFIRMED",
  CANCELLED: "ORDER_CANCELLED",
  IN_DELIVERY: "ORDER_IN_DELIVERY",
};

/**
 * Sends the e-mails of ADR-0022 §1 after the business operation has
 * committed (ADR-0011). Every entry is logged first; a failure is recorded
 * and reported, and never thrown: the order or the account already exists.
 */
export function makeNotifications(deps: NotificationsDeps) {
  const report = deps.report ?? ((event: string) => console.error(`[notifications] ${event}`));

  async function deliver(kind: NotificationKind, recipient: string | null, payload: NotificationPayload): Promise<void> {
    try {
      const at = deps.clock.now();
      if (!recipient) {
        await deps.log.record({ kind, recipient: null, payload, status: "SKIPPED", skipCode: SKIP_REASONS.officeEmailMissing, at });
        return;
      }
      if (!deps.sender) {
        await deps.log.record({ kind, recipient, payload, status: "SKIPPED", skipCode: SKIP_REASONS.notConfigured, at });
        return;
      }
      const id = await deps.log.record({ kind, recipient, payload, status: "PENDING", skipCode: null, at });
      const sent = await attempt({ ...deps, sender: deps.sender }, { id, kind, recipient, payload });
      if (!sent) report(`notification_failed kind=${kind}`);
    } catch (error) {
      report(`notification_error kind=${kind} error=${error instanceof Error ? error.name : "unknown"}`);
    }
  }

  async function toOffice(kind: NotificationKind, payload: NotificationPayload): Promise<void> {
    if (!OFFICE_KINDS.has(kind)) throw new Error(`${kind} is not an office notification`);
    let email: string | null = null;
    try {
      email = (await deps.office.get()).email;
    } catch (error) {
      report(`notification_error kind=${kind} error=${error instanceof Error ? error.name : "unknown"}`);
      return;
    }
    await deliver(kind, email, payload);
  }

  async function customerOf(actor: Actor, customerId: string) {
    try {
      const contact = await deps.contacts.find(actor, customerId);
      if (!contact) report("notification_customer_not_found");
      return contact;
    } catch (error) {
      report(`notification_error kind=customer_lookup error=${error instanceof Error ? error.name : "unknown"}`);
      return null;
    }
  }

  const orderPayload = (order: OrderNotice, contactName: string): NotificationPayload => ({
    contactName,
    businessName: order.businessName,
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    deliveryDate: order.deliveryDate,
    total: order.total,
  });

  return {
    async registrationReceived(customer: CustomerNotice): Promise<void> {
      await deliver("REGISTRATION_RECEIVED", customer.email, { contactName: customer.contactName, businessName: customer.businessName });
      await toOffice("NEW_REGISTRATION", {
        customerId: customer.customerId,
        businessName: customer.businessName,
        contactName: customer.contactName,
        email: customer.email,
        city: customer.city,
      });
    },

    async accountApproved(customer: CustomerNotice): Promise<void> {
      await deliver("ACCOUNT_APPROVED", customer.email, { contactName: customer.contactName, businessName: customer.businessName });
    },

    async accountRejected(customer: CustomerNotice & { readonly reason: string }): Promise<void> {
      await deliver("ACCOUNT_REJECTED", customer.email, { contactName: customer.contactName, businessName: customer.businessName, reason: customer.reason });
    },

    async orderPlaced(actor: Actor, order: OrderNotice): Promise<void> {
      const contact = await customerOf(actor, order.customerId);
      if (contact) await deliver("ORDER_RECEIVED", contact.email, orderPayload(order, contact.contactName));
      await toOffice("NEW_ORDER", orderPayload(order, ""));
    },

    async orderStatusChanged(actor: Actor, change: OrderNotice & { readonly status: NotifiedOrderStatus; readonly reason: string | null }): Promise<void> {
      const contact = await customerOf(actor, change.customerId);
      if (!contact) return;
      await deliver(STATUS_KINDS[change.status], contact.email, { ...orderPayload(change, contact.contactName), reason: change.reason ?? "" });
    },
  };
}

export type Notifications = ReturnType<typeof makeNotifications>;
