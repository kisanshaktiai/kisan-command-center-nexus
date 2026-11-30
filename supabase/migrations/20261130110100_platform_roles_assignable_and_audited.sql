-- ============================================================================
-- Platform roles, step 3: all seven roles can be given to a user, and every
-- change to the role catalogue is written to the admin audit log.
-- Repo: kisan-command-center-nexus (SaaS Admin Portal).
-- Builds on 20261129230100 (catalogue) and 20261130100100 (levels).
--
-- Why this is safe now: 20261130100200 (applied 2026-11-30) closed the thirteen
-- policies that let any admin row in. A user holding one of the four limited roles
-- can sign in and sees only the modules of that role; the screens stay empty until
-- that module's data access is added. They can never reach Owner-only server
-- actions, which check the Owner role inside the functions.
--
-- Traceability: admin_users already has the trigger audit_admin_user_changes, so
-- every invite, role change and deactivation is already logged. This file adds the
-- same for the catalogue itself, using the existing log_admin_action() helper, so
-- a change to what a role may open is logged with who did it and when.
--
-- Can affect: SaaS Admin Portal > Admin Users (invite list and change-role list
-- now show all seven roles; "Roles & rights" unchanged). Nothing else.
-- Re-test: Admin Users > Invite shows seven roles; invite a Viewer, sign in as
-- that user: only Overview and Monitoring appear.
-- ============================================================================

-- BLOCK 1: audit trigger for the catalogue.
CREATE OR REPLACE FUNCTION public.audit_platform_role_changes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.log_admin_action(
      ('platform_role_' || lower(TG_TABLE_NAME) || '_deleted')::varchar,
      NULL,
      jsonb_build_object('table', TG_TABLE_NAME, 'old', to_jsonb(OLD))
    );
    RETURN OLD;
  END IF;
  PERFORM public.log_admin_action(
    ('platform_role_' || lower(TG_TABLE_NAME) || '_' || lower(TG_OP))::varchar,
    NULL,
    jsonb_build_object('table', TG_TABLE_NAME,
                       'old', CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) END,
                       'new', to_jsonb(NEW))
  );
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.audit_platform_role_changes() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER audit_platform_roles_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.platform_roles
  FOR EACH ROW EXECUTE FUNCTION public.audit_platform_role_changes();

CREATE TRIGGER audit_platform_role_modules_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.platform_role_modules
  FOR EACH ROW EXECUTE FUNCTION public.audit_platform_role_changes();

-- BLOCK 2: all four limited roles can now be given to a user. This runs after the
-- trigger exists, so the switch-on itself is the first audited catalogue change.
UPDATE public.platform_roles
SET is_assignable = true, updated_at = now()
WHERE role_key IN ('operations_manager', 'content_manager', 'finance_manager', 'viewer')
  AND is_assignable = false;

-- VERIFY:
--   SELECT role_key, is_assignable FROM public.platform_roles ORDER BY sort_order;  -- all true
--   SELECT action, details->'new'->>'role_key', created_at FROM public.admin_audit_logs
--   WHERE action LIKE 'platform_role_%' ORDER BY created_at DESC;                   -- 4 rows
--
-- ROLLBACK:
--   UPDATE public.platform_roles SET is_assignable = false
--   WHERE role_key IN ('operations_manager','content_manager','finance_manager','viewer');
--   (The triggers can stay; they only write log rows.)
