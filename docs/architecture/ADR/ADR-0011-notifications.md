# ADR-0011: Notifications behind a port, sent after commit and logged

- **Status:** Accepted (implemented in Milestone 5)
- **Date:** 2026-12-06

## Decision
- The `notifications` module defines a `NotificationSender` port
  (`send(message)`), with a Resend adapter and an in-memory adapter for tests.
- Business use cases never import Resend. They request notifications through an
  application service after their transaction **commits**.
- Each notification is recorded in `notification_log`
  (PENDING → SENT | FAILED, attempts, last error without PII). A failure never
  rolls back or invalidates the committed business operation; failed messages
  can be retried by an admin action or scheduled job.
- Email templates are rendered in the notifications module; content is Spanish.

## Alternatives considered
- Sending inside the transaction: an email outage would block orders.
- Full outbox with a worker: more reliable but needs a job runner; the log
  table is a step toward it.

## Consequences
Possible (rare) "order saved but email not sent" situations are visible and
recoverable.

## Future considerations
Promote `notification_log` to a transactional outbox (written in the same
transaction) processed by Vercel Cron or a queue.
