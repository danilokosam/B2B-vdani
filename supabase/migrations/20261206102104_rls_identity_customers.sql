-- Row Level Security for identity, customers and pricing (ADR-0004, ADR-0015).
-- Every user-facing query runs as role `authenticated` with the user's id in
-- auth.uid() (see src/shared/infrastructure/db/rls.ts). The Data API does not
-- expose `public`, and `anon` gets no privileges on application tables.

-- ---------------------------------------------------------------------------
-- Helper functions (schema `app`). SECURITY DEFINER so policies can look up
-- roles and customer links without recursive RLS checks; search_path is empty
-- to prevent object-shadowing attacks, so every name is schema-qualified.
-- ---------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS app;--> statement-breakpoint
REVOKE ALL ON SCHEMA app FROM PUBLIC;--> statement-breakpoint
GRANT USAGE ON SCHEMA app TO authenticated;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.app_users u
    WHERE u.id = (SELECT auth.uid()) AND u.role = 'ADMIN' AND u.status = 'ACTIVE'
  );
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.current_customer_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT cu.customer_id
  FROM public.customer_users cu
  JOIN public.app_users u ON u.id = cu.user_id
  WHERE cu.user_id = (SELECT auth.uid()) AND u.status = 'ACTIVE'
  LIMIT 1;
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.is_admin() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.current_customer_id() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.is_admin() TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.current_customer_id() TO authenticated;--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Privileges: start from nothing, grant only what policies need.
-- Inserts of users, customers and links are system operations performed with
-- the privileged connection during registration (withPrivilegedTransaction).
-- ---------------------------------------------------------------------------
REVOKE ALL ON public.app_users, public.customers, public.customer_users,
  public.customer_delivery_addresses, public.price_lists FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT ON public.app_users TO authenticated;--> statement-breakpoint
GRANT SELECT, UPDATE ON public.customers TO authenticated;--> statement-breakpoint
GRANT SELECT ON public.customer_users TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON public.customer_delivery_addresses TO authenticated;--> statement-breakpoint
GRANT SELECT ON public.price_lists TO authenticated;--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------
CREATE POLICY app_users_select ON public.app_users FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR (SELECT app.is_admin()));--> statement-breakpoint

CREATE POLICY customers_select ON public.customers FOR SELECT TO authenticated
  USING (id = (SELECT app.current_customer_id()) OR (SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY customers_update ON public.customers FOR UPDATE TO authenticated
  USING (id = (SELECT app.current_customer_id()) OR (SELECT app.is_admin()))
  WITH CHECK (id = (SELECT app.current_customer_id()) OR (SELECT app.is_admin()));--> statement-breakpoint

CREATE POLICY customer_users_select ON public.customer_users FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT app.is_admin()));--> statement-breakpoint

CREATE POLICY customer_delivery_addresses_select ON public.customer_delivery_addresses FOR SELECT TO authenticated
  USING (customer_id = (SELECT app.current_customer_id()) OR (SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY customer_delivery_addresses_insert ON public.customer_delivery_addresses FOR INSERT TO authenticated
  WITH CHECK (customer_id = (SELECT app.current_customer_id()) OR (SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY customer_delivery_addresses_update ON public.customer_delivery_addresses FOR UPDATE TO authenticated
  USING (customer_id = (SELECT app.current_customer_id()) OR (SELECT app.is_admin()))
  WITH CHECK (customer_id = (SELECT app.current_customer_id()) OR (SELECT app.is_admin()));--> statement-breakpoint

-- Customers see only the price list assigned to them; admins see all.
CREATE POLICY price_lists_select ON public.price_lists FOR SELECT TO authenticated
  USING (
    (SELECT app.is_admin())
    OR id = (SELECT c.price_list_id FROM public.customers c WHERE c.id = (SELECT app.current_customer_id()))
  );--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Column protection: RLS filters rows, not columns. A customer may update its
-- own row, but only contact_name and phone; everything else (status, price
-- list, tax id, business data, approval fields) is admin-only. SECURITY
-- INVOKER so current_user is the effective role of the request.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.protect_customer_columns() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF current_user = 'authenticated' AND NOT (SELECT app.is_admin()) THEN
    IF (to_jsonb(NEW) - ARRAY['contact_name', 'phone', 'updated_at'])
       IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['contact_name', 'phone', 'updated_at']) THEN
      RAISE EXCEPTION 'Only administrators can change these customer fields'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint

CREATE TRIGGER customers_protect_columns
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION app.protect_customer_columns();--> statement-breakpoint

-- Customers cannot move an address to another customer or change its default flag.
CREATE OR REPLACE FUNCTION app.protect_delivery_address_columns() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF current_user = 'authenticated' AND NOT (SELECT app.is_admin()) THEN
    IF NEW.customer_id IS DISTINCT FROM OLD.customer_id OR NEW.is_default IS DISTINCT FROM OLD.is_default THEN
      RAISE EXCEPTION 'Only administrators can change these address fields'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint

CREATE TRIGGER customer_delivery_addresses_protect_columns
  BEFORE UPDATE ON public.customer_delivery_addresses
  FOR EACH ROW EXECUTE FUNCTION app.protect_delivery_address_columns();--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Reference data: a default price list so customers can be approved before
-- price-list management exists (Milestone 2). Idempotent.
-- ---------------------------------------------------------------------------
INSERT INTO public.price_lists (name, description)
VALUES ('Tarifa general', 'Tarifa por defecto para clientes nuevos')
ON CONFLICT (name) DO NOTHING;
