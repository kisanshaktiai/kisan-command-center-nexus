-- ============================================================================
-- Thirteen policies pass for ANY row in admin_users, whatever its role. Three of
-- them (payouts, plans, transactions) do not even check that the admin is active,
-- so a deactivated admin can still read and change money records.
-- With limited roles coming (Viewer, Finance Manager, ...) these thirteen would
-- hand every limited role full access to these tables. This file closes that
-- BEFORE any new role is switched on.
-- Repo: kisan-command-center-nexus. NOT APPLIED - review first.
--
-- Each policy is kept (same name, same table, same command). Only two things change:
--   predicate: "has a row in admin_users"  ->  public.is_authenticated_admin()
--              (active admin with role super_admin, platform_admin or admin - the
--               three roles that pass these policies today)
--   applies to: public -> authenticated, for the eight policies written "TO public".
--              A logged-out request never passed them (no auth.uid()), so nothing
--              is lost, and the check is no longer evaluated for logged-out requests.
--
-- Who loses access: a deactivated admin (payouts, plans, transactions) and the four
-- new roles. Live check 2026-11-30: both admin rows are active super_admin, so no
-- current account loses anything.
--
-- Can affect: SaaS Admin Portal > Lead Management (activities, assignments,
-- assignment and scoring rules), Billing (plans, transactions, payouts), NDVI data
-- status (processing logs), AI audit and retrieval logs, app versions. Tenant
-- Portal and Farmer App users never passed these policies; their own policies on
-- the same tables are untouched.
-- Re-test as Owner: Lead Management (open a lead, add an activity, assign it),
-- Billing Management, NDVI Data Status.
-- ============================================================================

ALTER POLICY "Admins can view all audit logs" ON public.ai_chat_audit_logs
  TO authenticated USING (public.is_authenticated_admin());

ALTER POLICY "Admins can manage app versions" ON public.app_versions
  TO authenticated USING (public.is_authenticated_admin());

ALTER POLICY "Admin users can manage lead activities" ON public.lead_activities
  USING (public.is_authenticated_admin());

ALTER POLICY "Admin users can manage assignment rules" ON public.lead_assignment_rules
  USING (public.is_authenticated_admin());

ALTER POLICY "Admin users can manage lead assignments" ON public.lead_assignments
  USING (public.is_authenticated_admin());

ALTER POLICY "Admin users can manage scoring rules" ON public.lead_scoring_rules
  USING (public.is_authenticated_admin());

ALTER POLICY "Admins can view NDVI processing logs" ON public.ndvi_processing_logs
  TO authenticated USING (public.is_authenticated_admin());

ALTER POLICY "Admins can manage NDVI spatial analytics" ON public.ndvi_spatial_analytics
  TO authenticated USING (public.is_authenticated_admin());

ALTER POLICY "Admins can manage all payouts" ON public.payouts
  TO authenticated USING (public.is_authenticated_admin());

ALTER POLICY "Admins can manage all plans" ON public.plans
  TO authenticated USING (public.is_authenticated_admin());

ALTER POLICY "Admins can view rag retrieval logs" ON public.rag_retrieval_logs
  TO authenticated USING (public.is_authenticated_admin());

ALTER POLICY "Admin users can manage team invitations" ON public.team_invitations
  USING (public.is_authenticated_admin());

ALTER POLICY "Admins can manage all transactions" ON public.transactions
  TO authenticated USING (public.is_authenticated_admin());

-- VERIFY (must return 0):
--   SELECT count(*) FROM pg_policies WHERE schemaname = 'public'
--     AND (coalesce(qual,'') || ' ' || coalesce(with_check,'')) ~ 'admin_users'
--     AND (coalesce(qual,'') || ' ' || coalesce(with_check,'')) !~ 'role';
--
-- ROLLBACK (per policy; none had a WITH CHECK before):
--   active-check form (ten policies):
--     ALTER POLICY "<name>" ON public.<table> USING (EXISTS (SELECT 1 FROM admin_users
--       WHERE admin_users.id = auth.uid() AND admin_users.is_active = true));
--   payouts, plans, transactions:
--     ALTER POLICY "<name>" ON public.<table> USING (EXISTS (SELECT 1 FROM admin_users
--       WHERE admin_users.id = auth.uid()));
--   the eight "TO authenticated" above were "TO public":
--     ALTER POLICY "<name>" ON public.<table> TO public;
