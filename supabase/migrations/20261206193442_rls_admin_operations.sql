-- Row Level Security for company settings, routes and delivery notes
-- (ADR-0004, ADR-0019, ADR-0020).
-- Company settings: read by admins and active customers (price display),
-- written by admins. Routes and delivery notes: admins only; customers and
-- `anon` get nothing. Issued delivery notes are frozen for every role: only
-- the void columns may change, once. Corrections are void + reissue.

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
REVOKE ALL ON public.company_settings, public.delivery_routes, public.delivery_route_customers,
  public.delivery_notes, public.delivery_note_lines FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT, UPDATE ON public.company_settings TO authenticated;--> statement-breakpoint
-- Routes are deactivated, never deleted (customers and history point at them).
GRANT SELECT, INSERT, UPDATE ON public.delivery_routes TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_route_customers TO authenticated;--> statement-breakpoint
-- DELETE only reaches drafts (policy below); lines go with their note.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_notes TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON public.delivery_note_lines TO authenticated;--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Company settings (single row)
-- ---------------------------------------------------------------------------
CREATE POLICY company_settings_select ON public.company_settings FOR SELECT TO authenticated
  USING ((SELECT app.is_admin()) OR (SELECT app.is_active_customer()));--> statement-breakpoint
CREATE POLICY company_settings_update ON public.company_settings FOR UPDATE TO authenticated
  USING ((SELECT app.is_admin())) WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Routes
-- ---------------------------------------------------------------------------
CREATE POLICY delivery_routes_admin ON public.delivery_routes FOR ALL TO authenticated
  USING ((SELECT app.is_admin())) WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY delivery_route_customers_admin ON public.delivery_route_customers FOR ALL TO authenticated
  USING ((SELECT app.is_admin())) WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Delivery notes
-- ---------------------------------------------------------------------------
CREATE POLICY delivery_notes_select ON public.delivery_notes FOR SELECT TO authenticated
  USING ((SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY delivery_notes_insert ON public.delivery_notes FOR INSERT TO authenticated
  WITH CHECK ((SELECT app.is_admin()) AND status = 'DRAFT' AND created_by_user_id = (SELECT auth.uid()));--> statement-breakpoint
CREATE POLICY delivery_notes_update ON public.delivery_notes FOR UPDATE TO authenticated
  USING ((SELECT app.is_admin()))
  WITH CHECK (
    (SELECT app.is_admin())
    AND (issued_by_user_id IS NULL OR status <> 'ISSUED' OR issued_by_user_id = (SELECT auth.uid()))
  );--> statement-breakpoint
CREATE POLICY delivery_notes_delete ON public.delivery_notes FOR DELETE TO authenticated
  USING ((SELECT app.is_admin()) AND status = 'DRAFT');--> statement-breakpoint

CREATE POLICY delivery_note_lines_select ON public.delivery_note_lines FOR SELECT TO authenticated
  USING ((SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY delivery_note_lines_insert ON public.delivery_note_lines FOR INSERT TO authenticated
  WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint
CREATE POLICY delivery_note_lines_update ON public.delivery_note_lines FOR UPDATE TO authenticated
  USING ((SELECT app.is_admin())) WITH CHECK ((SELECT app.is_admin()));--> statement-breakpoint

-- Issued notes never change (ADR-0009, ADR-0019 §3), for every role:
--   DRAFT  → may change observations, or become ISSUED (numbered, snapshot set);
--   ISSUED → may only become VOIDED (void columns), nothing else;
--   VOIDED → frozen.
-- The order, creator and creation time never change.
CREATE OR REPLACE FUNCTION app.protect_delivery_notes() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF NEW.order_id IS DISTINCT FROM OLD.order_id
     OR NEW.created_by_user_id IS DISTINCT FROM OLD.created_by_user_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Delivery note origin cannot be changed' USING ERRCODE = '42501';
  END IF;
  IF OLD.status = 'DRAFT' AND NEW.status IN ('DRAFT', 'ISSUED') THEN
    RETURN NEW;
  END IF;
  IF OLD.status = 'ISSUED' AND NEW.status = 'VOIDED'
     AND (to_jsonb(NEW) - ARRAY['status', 'voided_at', 'voided_by_user_id', 'voided_reason'])
         = (to_jsonb(OLD) - ARRAY['status', 'voided_at', 'voided_by_user_id', 'voided_reason']) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Issued delivery notes cannot be changed' USING ERRCODE = '42501';
END;
$$;--> statement-breakpoint
CREATE TRIGGER delivery_notes_protect
  BEFORE UPDATE ON public.delivery_notes
  FOR EACH ROW EXECUTE FUNCTION app.protect_delivery_notes();--> statement-breakpoint

-- Lines: added only to drafts; afterwards only the delivered quantity and the
-- actual weight change, and only while the note is a draft.
CREATE OR REPLACE FUNCTION app.protect_delivery_note_lines() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_status public.delivery_note_status;
BEGIN
  SELECT n.status INTO v_status FROM public.delivery_notes n WHERE n.id = NEW.delivery_note_id;
  IF v_status IS DISTINCT FROM 'DRAFT' THEN
    RAISE EXCEPTION 'Only draft delivery notes can be changed' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE'
     AND (to_jsonb(NEW) - ARRAY['delivered_milli', 'actual_weight_milli'])
         IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['delivered_milli', 'actual_weight_milli']) THEN
    RAISE EXCEPTION 'Only delivered quantity and actual weight can be changed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER delivery_note_lines_protect
  BEFORE INSERT OR UPDATE ON public.delivery_note_lines
  FOR EACH ROW EXECUTE FUNCTION app.protect_delivery_note_lines();--> statement-breakpoint

-- The business fills its data in at /admin/ajustes. Until then delivery notes
-- cannot be issued (COMPANY_DATA_INCOMPLETE). Net prices and non-valued notes
-- by default (ADR-0019).
INSERT INTO public.company_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
