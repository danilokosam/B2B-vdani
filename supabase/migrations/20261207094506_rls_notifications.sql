-- Row Level Security for the e-mail log (ADR-0004, ADR-0011, ADR-0022).
-- Admins read it; nobody writes it as a user. Entries are written by the
-- application as a system operation (withPrivilegedTransaction), because
-- e-mails follow actions by anonymous visitors and customers. Customers and
-- `anon` get nothing: the log holds other customers' addresses.

REVOKE ALL ON public.notification_log FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT ON public.notification_log TO authenticated;--> statement-breakpoint

CREATE POLICY notification_log_select ON public.notification_log FOR SELECT TO authenticated
  USING ((SELECT app.is_admin()));
