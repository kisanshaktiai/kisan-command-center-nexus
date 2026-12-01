-- Tenant onboarding: let platform owners save a tenant's own record from the SaaS Admin Portal.
--
-- Evidence (2026-12-01): public.tenants has row-level security on and exactly one UPDATE
-- policy, tenant_admins_can_update_tenant (the tenant's own owner/admin members). A platform
-- admin who is not a member of the tenant can read it (tenants_select_via_user_tenants allows
-- is_super_admin()) but an update changes no row and returns no error. 7 of 8 tenants have no
-- platform admin as a member, so on those the onboarding Billing Plan and Go Live steps
-- reported success and saved nothing.
--
-- This adds one policy. It removes and changes nothing. is_super_admin() is true for active
-- admin_users with role super_admin or platform_admin only; tenant users and farmers are
-- not affected. The triggers on public.tenants (delete block, licence guard) still apply.
--
-- Undo (reviewable, not run): DROP POLICY tenants_update_platform_admin ON public.tenants;

CREATE POLICY tenants_update_platform_admin ON public.tenants
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_super_admin()))
  WITH CHECK ((SELECT public.is_super_admin()));
