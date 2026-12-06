-- Row Level Security for catalog and pricing (ADR-0004, ADR-0016).
-- Customers read only the non-archived catalog and only the prices of their
-- own list, and only while their customer account is ACTIVE. All writes are
-- admin-only. `anon` gets nothing.

-- ---------------------------------------------------------------------------
-- Helpers (SECURITY DEFINER, empty search_path: every name schema-qualified).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.is_active_customer() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.id = (SELECT app.current_customer_id()) AND c.status = 'ACTIVE'
  );
$$;--> statement-breakpoint

-- Price list of the current user's customer, only while the customer is ACTIVE.
CREATE OR REPLACE FUNCTION app.current_price_list_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT c.price_list_id FROM public.customers c
  WHERE c.id = (SELECT app.current_customer_id()) AND c.status = 'ACTIVE';
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.is_active_customer() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.current_price_list_id() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.is_active_customer() TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.current_price_list_id() TO authenticated;--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
REVOKE ALL ON public.products, public.product_formats, public.product_images,
  public.price_list_items FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON public.products TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON public.product_formats TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_images TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.price_list_items TO authenticated;--> statement-breakpoint
GRANT INSERT, UPDATE ON public.price_lists TO authenticated;--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Catalog policies
-- ---------------------------------------------------------------------------
CREATE POLICY products_select ON public.products FOR SELECT TO authenticated
  USING ((SELECT app.is_admin()) OR (archived_at IS NULL AND (SELECT app.is_active_customer())));--> statement-breakpoint
CREATE POLICY products_insert ON public.products FOR INSERT TO authenticated
  WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY products_update ON public.products FOR UPDATE TO authenticated
  USING ((SELECT app.is_admin())) WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint

CREATE POLICY product_formats_select ON public.product_formats FOR SELECT TO authenticated
  USING (
    (SELECT app.is_admin())
    OR (
      archived_at IS NULL
      AND (SELECT app.is_active_customer())
      AND EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.archived_at IS NULL)
    )
  );--> statement-breakpoint
CREATE POLICY product_formats_insert ON public.product_formats FOR INSERT TO authenticated
  WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY product_formats_update ON public.product_formats FOR UPDATE TO authenticated
  USING ((SELECT app.is_admin())) WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint

CREATE POLICY product_images_select ON public.product_images FOR SELECT TO authenticated
  USING (
    (SELECT app.is_admin())
    OR (
      (SELECT app.is_active_customer())
      AND EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.archived_at IS NULL)
    )
  );--> statement-breakpoint
CREATE POLICY product_images_insert ON public.product_images FOR INSERT TO authenticated
  WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY product_images_update ON public.product_images FOR UPDATE TO authenticated
  USING ((SELECT app.is_admin())) WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY product_images_delete ON public.product_images FOR DELETE TO authenticated
  USING ((SELECT app.is_admin()));--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Pricing policies (price_lists_select already exists from Milestone 1)
-- ---------------------------------------------------------------------------
CREATE POLICY price_lists_insert ON public.price_lists FOR INSERT TO authenticated
  WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY price_lists_update ON public.price_lists FOR UPDATE TO authenticated
  USING ((SELECT app.is_admin())) WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint

CREATE POLICY price_list_items_select ON public.price_list_items FOR SELECT TO authenticated
  USING ((SELECT app.is_admin()) OR price_list_id = (SELECT app.current_price_list_id()));--> statement-breakpoint
CREATE POLICY price_list_items_insert ON public.price_list_items FOR INSERT TO authenticated
  WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY price_list_items_update ON public.price_list_items FOR UPDATE TO authenticated
  USING ((SELECT app.is_admin())) WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY price_list_items_delete ON public.price_list_items FOR DELETE TO authenticated
  USING ((SELECT app.is_admin()));
