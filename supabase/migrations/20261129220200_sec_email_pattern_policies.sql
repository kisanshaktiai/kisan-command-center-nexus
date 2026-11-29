-- ============================================================================
-- SEC-06 / SEC-37: fifteen policies let ANY account whose e-mail contains the
-- text "admin" read or change platform billing data. Each policy is kept (same
-- name, same table, same command) and only its predicate is replaced by the
-- database's own super-admin check.
-- Repo: kisan-command-center-nexus. NOT APPLIED - review, run one statement at a time.
--
-- Old predicate on all fifteen:  ((auth.jwt() ->> 'email'::text) ~~ '%admin%'::text)
-- New predicate:                 public.is_super_admin()
--   (is_super_admin() = active admin_users row with role super_admin or platform_admin;
--    it is executable by anon, so a logged-out request simply gets no rows.)
--
-- Can affect: SaaS Admin Portal > Billing Management (currency settings, tax,
-- automation rules, pricing models, invoice templates, analytics, retry logs,
-- subscription history), platform alerts, scheduled reports. Both existing super
-- admins keep access. Tenant Portal and Farmer App do not use these tables
-- (checked in both repos on 2026-11-29).
-- Re-test: open Billing Management and each of its tabs as super admin.
-- ============================================================================

ALTER POLICY "Admins can manage automation rules" ON public.billing_automation_rules
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

ALTER POLICY "Admins can manage currency rates" ON public.currency_rates
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

ALTER POLICY "Super admins can access all financial metrics" ON public.financial_metrics
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

ALTER POLICY "Admins can manage invoice templates" ON public.invoice_templates
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

ALTER POLICY "Super admins can manage all pending requests" ON public.pending_admin_requests
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

ALTER POLICY "Super admins can access all alerts" ON public.platform_alerts
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

ALTER POLICY "Admins can manage pricing models" ON public.pricing_models
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

ALTER POLICY "Super admins can manage scheduled reports" ON public.scheduled_reports
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

ALTER POLICY "Super admins can access all metrics" ON public.system_metrics
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

ALTER POLICY "Admins can manage tax configs" ON public.tax_configurations
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

ALTER POLICY "Super admins can access all usage analytics" ON public.usage_analytics
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

ALTER POLICY "Admins can view billing analytics" ON public.billing_analytics
  USING (public.is_super_admin());

ALTER POLICY "Admins can view notifications" ON public.billing_notifications
  USING (public.is_super_admin());

ALTER POLICY "Admins can view payment retry logs" ON public.payment_retry_logs
  USING (public.is_super_admin());

ALTER POLICY "Admins can view subscription history" ON public.subscription_change_history
  USING (public.is_super_admin());

-- VERIFY (must return 0):
--   SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND qual LIKE '%~~ ''%admin%''%';
--
-- ROLLBACK (per policy; ALL policies had no WITH CHECK before):
--   ALTER POLICY "<name>" ON public.<table>
--     USING (((auth.jwt() ->> 'email'::text) ~~ '%admin%'::text));
