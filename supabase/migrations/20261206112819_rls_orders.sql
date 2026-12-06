-- Row Level Security for cart, orders, delivery settings and document numbers
-- (ADR-0004, ADR-0010, ADR-0013, ADR-0017).
-- Customers work only on their own cart and orders, and only while ACTIVE.
-- Orders keep their snapshot forever: only `status` (and `updated_at`) may
-- change; a customer may only cancel their own PENDING order. Items and
-- history are append-only. `anon` gets nothing.

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
REVOKE ALL ON public.carts, public.cart_items, public.orders, public.order_items, public.order_status_history,
  public.delivery_settings, public.delivery_blackout_dates, public.document_counters FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.carts TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cart_items TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON public.orders TO authenticated;--> statement-breakpoint
-- Items and history: no UPDATE or DELETE for anyone using the application role.
GRANT SELECT, INSERT ON public.order_items TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT ON public.order_status_history TO authenticated;--> statement-breakpoint
GRANT SELECT, UPDATE ON public.delivery_settings TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON public.delivery_blackout_dates TO authenticated;--> statement-breakpoint
-- document_counters: no grants at all; reached only through app.next_document_number().

-- ---------------------------------------------------------------------------
-- Cart: own cart of an ACTIVE customer. Admins have no business here.
-- ---------------------------------------------------------------------------
CREATE POLICY carts_own ON public.carts FOR ALL TO authenticated
  USING (customer_id = (SELECT app.current_customer_id()) AND (SELECT app.is_active_customer()))
  WITH CHECK (customer_id = (SELECT app.current_customer_id()) AND (SELECT app.is_active_customer()));--> statement-breakpoint
CREATE POLICY cart_items_own ON public.cart_items FOR ALL TO authenticated
  USING (customer_id = (SELECT app.current_customer_id()) AND (SELECT app.is_active_customer()))
  WITH CHECK (customer_id = (SELECT app.current_customer_id()) AND (SELECT app.is_active_customer()));--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
CREATE POLICY orders_select ON public.orders FOR SELECT TO authenticated
  USING ((SELECT app.is_admin()) OR customer_id = (SELECT app.current_customer_id()));--> statement-breakpoint
CREATE POLICY orders_insert ON public.orders FOR INSERT TO authenticated
  WITH CHECK (
    customer_id = (SELECT app.current_customer_id())
    AND (SELECT app.is_active_customer())
    AND status = 'PENDING'
    AND placed_by_user_id = (SELECT auth.uid())
  );--> statement-breakpoint
CREATE POLICY orders_update ON public.orders FOR UPDATE TO authenticated
  USING ((SELECT app.is_admin()) OR customer_id = (SELECT app.current_customer_id()))
  WITH CHECK ((SELECT app.is_admin()) OR customer_id = (SELECT app.current_customer_id()));--> statement-breakpoint

-- History never changes (ADR-0009): everything but status is frozen for every
-- role, and a non-admin may only cancel a PENDING order.
CREATE OR REPLACE FUNCTION app.protect_order_columns() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF (to_jsonb(NEW) - ARRAY['status', 'updated_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'updated_at']) THEN
    RAISE EXCEPTION 'Order data cannot be changed after placement' USING ERRCODE = '42501';
  END IF;
  IF current_user = 'authenticated' AND NOT (SELECT app.is_admin())
     AND NOT (OLD.status = 'PENDING' AND NEW.status = 'CANCELLED') THEN
    RAISE EXCEPTION 'Status change not allowed for customers' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER orders_protect_columns
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION app.protect_order_columns();--> statement-breakpoint

CREATE POLICY order_items_select ON public.order_items FOR SELECT TO authenticated
  USING (
    (SELECT app.is_admin())
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = (SELECT app.current_customer_id()))
  );--> statement-breakpoint
CREATE POLICY order_items_insert ON public.order_items FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT app.is_active_customer())
    AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.customer_id = (SELECT app.current_customer_id()) AND o.status = 'PENDING'
    )
  );--> statement-breakpoint

CREATE POLICY order_status_history_select ON public.order_status_history FOR SELECT TO authenticated
  USING (
    (SELECT app.is_admin())
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = (SELECT app.current_customer_id()))
  );--> statement-breakpoint
CREATE POLICY order_status_history_insert ON public.order_status_history FOR INSERT TO authenticated
  WITH CHECK (
    changed_by_user_id = (SELECT auth.uid())
    AND (
      ((SELECT app.is_admin()) AND changed_by_role = 'ADMIN')
      OR (
        changed_by_role = 'CUSTOMER'
        AND to_status IN ('PENDING', 'CANCELLED')
        AND (SELECT app.is_active_customer())
        AND EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = (SELECT app.current_customer_id()))
      )
    )
  );--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Document numbers. SECURITY DEFINER: the counters table has no grants. The
-- row lock taken by the upsert serializes concurrent orders, so numbers are
-- unique; a rolled-back order may leave a gap (orders are not invoices).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.next_document_number(p_series text, p_year integer) RETURNS bigint
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_next bigint;
BEGIN
  IF NOT ((SELECT app.is_admin()) OR (p_series = 'PED' AND (SELECT app.is_active_customer()))) THEN
    RAISE EXCEPTION 'Document numbering not allowed' USING ERRCODE = '42501';
  END IF;
  IF p_year NOT BETWEEN 2000 AND 2999 OR p_series !~ '^[A-Z]{3}$' THEN
    RAISE EXCEPTION 'Invalid document series or year' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.document_counters AS c (series, year, last_value)
  VALUES (p_series, p_year, 1)
  ON CONFLICT (series, year) DO UPDATE SET last_value = c.last_value + 1
  RETURNING c.last_value INTO v_next;
  RETURN v_next;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.next_document_number(text, integer) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.next_document_number(text, integer) TO authenticated;--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Delivery settings (ADR-0013): read by admins and active customers, written
-- by admins.
-- ---------------------------------------------------------------------------
CREATE POLICY delivery_settings_select ON public.delivery_settings FOR SELECT TO authenticated
  USING ((SELECT app.is_admin()) OR (SELECT app.is_active_customer()));--> statement-breakpoint
CREATE POLICY delivery_settings_update ON public.delivery_settings FOR UPDATE TO authenticated
  USING ((SELECT app.is_admin())) WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY delivery_blackout_dates_select ON public.delivery_blackout_dates FOR SELECT TO authenticated
  USING ((SELECT app.is_admin()) OR (SELECT app.is_active_customer()));--> statement-breakpoint
CREATE POLICY delivery_blackout_dates_insert ON public.delivery_blackout_dates FOR INSERT TO authenticated
  WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY delivery_blackout_dates_delete ON public.delivery_blackout_dates FOR DELETE TO authenticated
  USING ((SELECT app.is_admin()));--> statement-breakpoint

-- Invented starting values (product owner, 2026-12-06): the business sets its
-- real rules at /admin/ajustes. Monday–Friday, cutoff 12:00, 1 lead day,
-- 30-day horizon, no minimum order.
INSERT INTO public.delivery_settings (id, delivery_weekdays, cutoff_minutes, lead_days, horizon_days, minimum_order_cents)
VALUES (1, '{1,2,3,4,5}', 720, 1, 30, 0)
ON CONFLICT (id) DO NOTHING;
