-- ############################################################################
-- SUPERSEDED - DO NOT RUN. Replaced by 20261129230100_platform_roles_catalogue.sql,
-- which ties admin_users.role to the role catalogue instead of a three-value CHECK.
-- Kept in the repository only as a record. It was never applied to the live database.
-- ############################################################################

-- ============================================================================
-- SEC-17 (part 1): make the platform-admin table structurally safe.
-- Repo: kisan-command-center-nexus (SaaS Admin Portal). NOT APPLIED - review, then
-- run ONE BLOCK AT A TIME in the SQL runner. No temp tables, no session settings.
--
-- Live facts checked on 2026-11-29: admin_users has 2 rows, both role 'super_admin',
-- both ids exist in auth.users. role is free text with no CHECK; id has no FK.
--
-- Can affect: SaaS Admin Portal > Admin Users (invite admin, change role,
-- activate/deactivate). Tenant Portal and Farmer App do not write admin_users.
-- Re-test after running: sign in as super admin; open Admin Users; invite an admin;
-- change a role; deactivate and reactivate.
-- ============================================================================

-- BLOCK 1: only the three role values the code and policies already use are allowed.
ALTER TABLE public.admin_users
  ADD CONSTRAINT admin_users_role_allowed
  CHECK (role IN ('super_admin', 'platform_admin', 'admin')) NOT VALID;

-- BLOCK 2: validate against existing rows (2 rows, both 'super_admin').
ALTER TABLE public.admin_users VALIDATE CONSTRAINT admin_users_role_allowed;

-- BLOCK 3: an admin row must belong to a real auth user. RESTRICT means an auth
-- user who is an admin cannot be deleted until the admin row is deactivated/removed
-- on purpose (protects against the user-management 'deactivate' hard delete).
ALTER TABLE public.admin_users
  ADD CONSTRAINT admin_users_id_auth_fk
  FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE RESTRICT NOT VALID;

-- BLOCK 4: validate (0 orphan rows today).
ALTER TABLE public.admin_users VALIDATE CONSTRAINT admin_users_id_auth_fk;

-- BLOCK 5: the id must always be supplied (the auth user id), never a random uuid.
ALTER TABLE public.admin_users ALTER COLUMN id DROP DEFAULT;

-- VERIFY:
--   SELECT conname, convalidated, pg_get_constraintdef(oid)
--   FROM pg_constraint WHERE conrelid = 'public.admin_users'::regclass;
--
-- ROLLBACK (each line independent):
--   ALTER TABLE public.admin_users DROP CONSTRAINT admin_users_role_allowed;
--   ALTER TABLE public.admin_users DROP CONSTRAINT admin_users_id_auth_fk;
--   ALTER TABLE public.admin_users ALTER COLUMN id SET DEFAULT gen_random_uuid();
