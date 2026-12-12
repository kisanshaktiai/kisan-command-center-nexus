-- ============================================================================
-- Platform roles, step 2: a read / edit level per role and module.
-- Repo: kisan-command-center-nexus (SaaS Admin Portal). NOT APPLIED - review first.
-- Builds on 20261129230100_platform_roles_catalogue.sql (applied 2026-11-29).
-- No temp tables, no session settings.
--
-- Approved rule (2026-11-30):
--   1. A role can read the tables of the modules it holds.
--   2. A role can add and edit in a module only where its level is "edit".
--      It can never delete.
--   3. Server actions stay with the Owner.
--   4. Access is given only by NEW policies; no existing policy is changed here.
--
-- What this file does: adds one column to platform_role_modules, sets the approved
-- levels, adds one helper function. It gives nobody any new access by itself; the
-- helper is used by the per-module policy files that follow.
--
-- Can affect: nothing visible. SaaS Admin Portal > Admin Users > "Roles & rights"
-- reads this table and ignores the new column.
-- ============================================================================

-- BLOCK 1: the level. false = read only, true = may add and edit.
ALTER TABLE public.platform_role_modules
  ADD COLUMN IF NOT EXISTS can_edit boolean NOT NULL DEFAULT false;

-- BLOCK 2: the approved levels. Every pair not listed here stays read only.
UPDATE public.platform_role_modules m
SET can_edit = true
FROM (VALUES
  ('super_admin','overview'),('super_admin','tenants'),('super_admin','leads'),('super_admin','admin_users'),
  ('super_admin','monitoring'),('super_admin','ai_control'),('super_admin','knowledge'),('super_admin','governance'),
  ('super_admin','master_data'),('super_admin','satellite'),('super_admin','billing'),('super_admin','configuration'),
  ('platform_admin','overview'),('platform_admin','tenants'),('platform_admin','leads'),
  ('platform_admin','monitoring'),('platform_admin','ai_control'),('platform_admin','knowledge'),('platform_admin','governance'),
  ('platform_admin','master_data'),('platform_admin','satellite'),('platform_admin','billing'),('platform_admin','configuration'),
  ('admin','leads'),('admin','master_data'),('admin','knowledge'),
  ('operations_manager','leads'),('operations_manager','configuration'),
  ('content_manager','governance'),('content_manager','knowledge'),('content_manager','master_data'),
  ('finance_manager','billing')
) AS v(role_key, module_key)
WHERE m.role_key = v.role_key AND m.module_key = v.module_key;

-- BLOCK 3: may the caller add and edit in this module? The owner role always may.
-- Same shape as has_platform_module(). Not executable by anon.
CREATE OR REPLACE FUNCTION public.has_platform_module_edit(p_module text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users a
    JOIN public.platform_roles r ON r.role_key = a.role
    WHERE a.id = auth.uid()
      AND a.is_active = true
      AND (
        r.is_owner
        OR EXISTS (
          SELECT 1 FROM public.platform_role_modules m
          WHERE m.role_key = a.role AND m.module_key = p_module AND m.can_edit = true
        )
      )
  );
$function$;

REVOKE ALL ON FUNCTION public.has_platform_module_edit(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_platform_module_edit(text) TO authenticated, service_role;

-- VERIFY:
--   SELECT role_key, string_agg(module_key || CASE WHEN can_edit THEN ':edit' ELSE ':read' END, ', ' ORDER BY module_key)
--   FROM public.platform_role_modules GROUP BY role_key;
--
-- ROLLBACK:
--   UPDATE public.platform_role_modules SET can_edit = false;
--   (The column and the helper can stay unused.)
