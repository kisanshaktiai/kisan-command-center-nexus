-- ============================================================================
-- Billing module: data access for roles that hold the "billing" module.
-- Repo: kisan-command-center-nexus. NOT APPLIED - review first.
-- Run after 20261130100100 (levels) and 20261130100200 (any-admin policies).
--
-- Only NEW policies are created. No existing policy, table or function is changed,
-- so everything that works today keeps working exactly as it does.
--
-- Tables come from the code of the three billing screens (Billing Management,
-- Subscription Management, Activation Codes) at commit 2cef115:
--   read:        activation_code_batches, activation_codes, activation_logs,
--                billing_plans, plans, subscription_plans, subscriptions,
--                transactions, payouts, tenants
--   add / edit:  billing_plans, plans, subscription_plans   (plan definitions)
--   never:       delete on anything
-- The views active_subscriptions and pending_payouts run with the caller's rights,
-- so they follow the policies on subscriptions, payouts, plans, tenants.
--
-- Deliberately NOT given:
--   - add / edit on subscriptions, transactions, payouts (money and entitlement
--     records stay with the Owner),
--   - farmers (the billing screen only counts them; personal data is not opened),
--   - the activation code actions (generate, release, revoke, set entitlement):
--     those database functions check is_super_admin() themselves and are unchanged.
--
-- The policies pass only for an active platform admin whose role holds the billing
-- module, so Tenant Portal and Farmer App users get nothing new.
--
-- Can affect: SaaS Admin Portal, for a Finance Manager (and the Owner, who already
-- has all of it). Last block makes the Finance Manager role assignable.
-- Re-test: as Owner, Billing Management, Subscription Management and Activation
-- Codes look the same as before. Then invite a Finance Manager, sign in as that
-- user: only Overview and Billing appear; plans can be added and edited; activation
-- codes can be seen but not generated.
-- ============================================================================

-- BLOCK 1: read.
CREATE POLICY platform_module_billing_read ON public.activation_code_batches
  FOR SELECT TO authenticated USING ((SELECT public.has_platform_module('billing')));
CREATE POLICY platform_module_billing_read ON public.activation_codes
  FOR SELECT TO authenticated USING ((SELECT public.has_platform_module('billing')));
CREATE POLICY platform_module_billing_read ON public.activation_logs
  FOR SELECT TO authenticated USING ((SELECT public.has_platform_module('billing')));
CREATE POLICY platform_module_billing_read ON public.billing_plans
  FOR SELECT TO authenticated USING ((SELECT public.has_platform_module('billing')));
CREATE POLICY platform_module_billing_read ON public.plans
  FOR SELECT TO authenticated USING ((SELECT public.has_platform_module('billing')));
CREATE POLICY platform_module_billing_read ON public.subscription_plans
  FOR SELECT TO authenticated USING ((SELECT public.has_platform_module('billing')));
CREATE POLICY platform_module_billing_read ON public.subscriptions
  FOR SELECT TO authenticated USING ((SELECT public.has_platform_module('billing')));
CREATE POLICY platform_module_billing_read ON public.transactions
  FOR SELECT TO authenticated USING ((SELECT public.has_platform_module('billing')));
CREATE POLICY platform_module_billing_read ON public.payouts
  FOR SELECT TO authenticated USING ((SELECT public.has_platform_module('billing')));
CREATE POLICY platform_module_billing_read ON public.tenants
  FOR SELECT TO authenticated USING ((SELECT public.has_platform_module('billing')));

-- BLOCK 2: add and edit plan definitions. No delete policy is created.
CREATE POLICY platform_module_billing_insert ON public.billing_plans
  FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_platform_module_edit('billing')));
CREATE POLICY platform_module_billing_update ON public.billing_plans
  FOR UPDATE TO authenticated
  USING ((SELECT public.has_platform_module_edit('billing')))
  WITH CHECK ((SELECT public.has_platform_module_edit('billing')));

CREATE POLICY platform_module_billing_insert ON public.plans
  FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_platform_module_edit('billing')));
CREATE POLICY platform_module_billing_update ON public.plans
  FOR UPDATE TO authenticated
  USING ((SELECT public.has_platform_module_edit('billing')))
  WITH CHECK ((SELECT public.has_platform_module_edit('billing')));

CREATE POLICY platform_module_billing_insert ON public.subscription_plans
  FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_platform_module_edit('billing')));
CREATE POLICY platform_module_billing_update ON public.subscription_plans
  FOR UPDATE TO authenticated
  USING ((SELECT public.has_platform_module_edit('billing')))
  WITH CHECK ((SELECT public.has_platform_module_edit('billing')));

-- BLOCK 3: the Finance Manager role can now be given to a user.
UPDATE public.platform_roles
SET is_assignable = true, updated_at = now()
WHERE role_key = 'finance_manager';

-- VERIFY:
--   SELECT tablename, policyname, cmd FROM pg_policies
--   WHERE schemaname = 'public' AND policyname LIKE 'platform_module_billing_%' ORDER BY 1, 3;   -- 16 rows
--   SELECT role_key, is_assignable FROM public.platform_roles ORDER BY sort_order;
--
-- ROLLBACK:
--   UPDATE public.platform_roles SET is_assignable = false WHERE role_key = 'finance_manager';
--   Each policy created here can be switched off without removing it:
--     ALTER POLICY <name> ON public.<table> USING (false);            -- read / update
--     ALTER POLICY <name> ON public.<table> WITH CHECK (false);       -- insert / update
