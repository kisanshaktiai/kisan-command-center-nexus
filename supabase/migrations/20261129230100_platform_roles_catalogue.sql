-- ============================================================================
-- SEC-17 / SEC-23: one role catalogue for the SaaS Admin Portal.
-- Repo: kisan-command-center-nexus (SaaS Admin Portal). NOT APPLIED - review, then
-- run ONE BLOCK AT A TIME. No temp tables, no session settings.
--
-- THIS FILE REPLACES 20261129220100_sec_admin_users_role_structure.sql.
-- Do NOT run that older file: its CHECK constraint allowed only three role values
-- and would refuse the new roles defined here. (Live check 2026-11-29: that older
-- file was never applied.)
--
-- What this adds (nothing existing is changed or removed):
--   platform_roles         - the list of platform roles, with a plain description
--   platform_role_modules  - which portal modules each role may open
--   has_platform_module()  - one database helper future policies can use
--   admin_users.role       - must be a role from the catalogue; admin_users.id must
--                            be a real auth user
--
-- The three role values in use today keep their exact stored text and their exact
-- database meaning: super_admin, platform_admin, admin. Existing helper functions
-- (is_super_admin, is_authenticated_admin, ...) are untouched.
--
-- Can affect: SaaS Admin Portal > Admin Users (role list, invite, change role),
-- the sidebar and every page (a role now sees only its modules). The two existing
-- accounts are super_admin and keep everything. Tenant Portal and Farmer App do not
-- read or write these tables.
-- Re-test: sign in as super admin - every menu must still be there; Admin Users >
-- "Roles & rights" must list the roles; invite an admin with role "Admin", accept,
-- sign in as that admin and confirm only its modules appear.
-- ============================================================================

-- BLOCK 1: the role catalogue.
CREATE TABLE IF NOT EXISTS public.platform_roles (
  role_key       text PRIMARY KEY CHECK (role_key ~ '^[a-z][a-z0-9_]{2,40}$'),
  display_name   text NOT NULL,
  description    text NOT NULL,
  sort_order     integer NOT NULL DEFAULT 100,
  is_owner       boolean NOT NULL DEFAULT false,   -- full access, cannot be narrowed
  is_assignable  boolean NOT NULL DEFAULT true,    -- may be given to a user today
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

-- BLOCK 2: which modules a role may open.
CREATE TABLE IF NOT EXISTS public.platform_role_modules (
  role_key    text NOT NULL REFERENCES public.platform_roles(role_key) ON UPDATE CASCADE ON DELETE RESTRICT,
  module_key  text NOT NULL CHECK (module_key IN (
                'overview','tenants','leads','admin_users','monitoring','ai_control',
                'knowledge','governance','master_data','satellite','billing','configuration')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role_key, module_key)
);

-- BLOCK 3: row level security. Any active platform admin may read the catalogue;
-- only a super admin may change it. The browser roles get no other access.
ALTER TABLE public.platform_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_role_modules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_roles FROM anon;
REVOKE ALL ON public.platform_role_modules FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.platform_roles FROM authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.platform_role_modules FROM authenticated;

CREATE POLICY platform_roles_read ON public.platform_roles
  FOR SELECT TO authenticated USING (public.is_admin_user());
CREATE POLICY platform_roles_write ON public.platform_roles
  FOR ALL TO authenticated
  USING (public.is_current_user_super_admin())
  WITH CHECK (public.is_current_user_super_admin());

CREATE POLICY platform_role_modules_read ON public.platform_role_modules
  FOR SELECT TO authenticated USING (public.is_admin_user());
CREATE POLICY platform_role_modules_write ON public.platform_role_modules
  FOR ALL TO authenticated
  USING (public.is_current_user_super_admin())
  WITH CHECK (public.is_current_user_super_admin());

-- BLOCK 4: the roles. The first three are the values already stored and checked by
-- existing policies and functions. The last four are defined now but NOT assignable
-- yet: the database policies do not recognise them, so a user holding one would see
-- empty screens. Each is switched on (is_assignable = true) when its data access is
-- added.
INSERT INTO public.platform_roles (role_key, display_name, description, sort_order, is_owner, is_assignable) VALUES
  ('super_admin',        'Owner (Super Admin)',  'Full control of the platform: tenants, billing, admin users, AI, rules, configuration. Every server action.', 10, true,  true),
  ('platform_admin',     'Platform Admin',       'Opens every module except Admin Users. Can read and edit platform data; server actions such as creating tenants, payments and invitations stay with the Owner.', 20, false, true),
  ('admin',              'Admin',                'Day-to-day staff: tenants, leads, master data, knowledge base and monitoring screens. No billing, AI control, rules or configuration.', 30, false, true),
  ('operations_manager', 'Operations Manager',   'Tenants, leads, onboarding, monitoring, satellite operations and white-label configuration.', 40, false, false),
  ('content_manager',    'Content Manager',      'Decision rules, hypotheses, observations, knowledge base and master data.', 50, false, false),
  ('finance_manager',    'Finance Manager',      'Billing, subscriptions and activation codes.', 60, false, false),
  ('viewer',             'Viewer',               'Read-only: overview and monitoring.', 70, false, false)
ON CONFLICT (role_key) DO NOTHING;

-- BLOCK 5: module access per role.
INSERT INTO public.platform_role_modules (role_key, module_key)
SELECT r.role_key, m.module_key
FROM (VALUES
  ('super_admin','overview'),('super_admin','tenants'),('super_admin','leads'),('super_admin','admin_users'),
  ('super_admin','monitoring'),('super_admin','ai_control'),('super_admin','knowledge'),('super_admin','governance'),
  ('super_admin','master_data'),('super_admin','satellite'),('super_admin','billing'),('super_admin','configuration'),
  ('platform_admin','overview'),('platform_admin','tenants'),('platform_admin','leads'),
  ('platform_admin','monitoring'),('platform_admin','ai_control'),('platform_admin','knowledge'),('platform_admin','governance'),
  ('platform_admin','master_data'),('platform_admin','satellite'),('platform_admin','billing'),('platform_admin','configuration'),
  ('admin','overview'),('admin','tenants'),('admin','leads'),('admin','master_data'),('admin','knowledge'),('admin','monitoring'),
  ('operations_manager','overview'),('operations_manager','tenants'),('operations_manager','leads'),
  ('operations_manager','monitoring'),('operations_manager','satellite'),('operations_manager','configuration'),
  ('content_manager','overview'),('content_manager','governance'),('content_manager','knowledge'),('content_manager','master_data'),
  ('finance_manager','overview'),('finance_manager','billing'),
  ('viewer','overview'),('viewer','monitoring')
) AS m(role_key, module_key)
JOIN public.platform_roles r ON r.role_key = m.role_key
ON CONFLICT (role_key, module_key) DO NOTHING;

-- BLOCK 6: admin_users.role must be a catalogue role (live rows: 2, both
-- 'super_admin'). NOT VALID first, then validated.
ALTER TABLE public.admin_users
  ADD CONSTRAINT admin_users_role_fk
  FOREIGN KEY (role) REFERENCES public.platform_roles(role_key)
  ON UPDATE CASCADE ON DELETE RESTRICT NOT VALID;

ALTER TABLE public.admin_users VALIDATE CONSTRAINT admin_users_role_fk;

-- BLOCK 7: an admin row must belong to a real auth user (0 orphan rows today).
-- RESTRICT: an auth user who is an admin cannot be deleted by accident.
ALTER TABLE public.admin_users
  ADD CONSTRAINT admin_users_id_auth_fk
  FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE RESTRICT NOT VALID;

ALTER TABLE public.admin_users VALIDATE CONSTRAINT admin_users_id_auth_fk;

-- BLOCK 8: the id is always the auth user id, never a random uuid. Every insert in
-- the code (user-invitations, user-permissions, admin-utilities) already supplies it.
ALTER TABLE public.admin_users ALTER COLUMN id DROP DEFAULT;

-- BLOCK 9: one helper for policies and functions: may the caller open this module?
-- The owner role always may. Not executable by anon.
CREATE OR REPLACE FUNCTION public.has_platform_module(p_module text)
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
          WHERE m.role_key = a.role AND m.module_key = p_module
        )
      )
  );
$function$;

REVOKE ALL ON FUNCTION public.has_platform_module(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_platform_module(text) TO authenticated, service_role;

-- VERIFY:
--   SELECT role_key, display_name, is_owner, is_assignable,
--          (SELECT count(*) FROM public.platform_role_modules m WHERE m.role_key = r.role_key) AS modules
--   FROM public.platform_roles r ORDER BY sort_order;
--   SELECT conname, convalidated FROM pg_constraint WHERE conrelid = 'public.admin_users'::regclass;
--
-- ROLLBACK (objects created by this file only):
--   ALTER TABLE public.admin_users DROP CONSTRAINT admin_users_role_fk;
--   ALTER TABLE public.admin_users DROP CONSTRAINT admin_users_id_auth_fk;
--   ALTER TABLE public.admin_users ALTER COLUMN id SET DEFAULT gen_random_uuid();
--   (The two new tables and the helper can stay unused; the portal falls back to
--    its built-in role list when it cannot read them.)
