-- ============================================================================
-- SEC-04 and SEC-20. Repo: kisan-command-center-nexus. NOT APPLIED - review, run one
-- statement at a time.
-- ============================================================================

-- STATEMENT 1 (SEC-04): the anon policy on user_invitations returned EVERY pending
-- invitation (token, e-mail, role) to anyone holding the public key, not only the
-- row for a token the caller knows. Token checks are done by the user-invitations
-- edge function with the service role, so the browser never needs this read.
-- Checked 2026-11-29: no anon read of this table in the SaaS Admin Portal, the
-- Tenant Portal or the Farmer App.
-- Can affect: invitation links (SaaS Admin "Accept Invitation" and "Admin Invite"
-- pages, Tenant Portal invitations). Re-test: send one invitation and open its link.
ALTER POLICY "Public can validate invitation by token" ON public.user_invitations
  USING (false);

-- STATEMENT 2 (SEC-20): any signed-in user could insert/update/delete the
-- bootstrap_completed row. Only a super admin may write it now. Reading the flag
-- stays public through the two existing SELECT policies, and a logged-out request
-- no longer fails with "permission denied for function is_current_user_super_admin"
-- because is_super_admin() is executable by anon.
-- Can affect: SaaS Admin login page (bootstrap status check). Re-test: open the
-- login page logged out, then sign in.
ALTER POLICY "Allow bootstrap operations" ON public.system_config
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- ROLLBACK:
--   ALTER POLICY "Public can validate invitation by token" ON public.user_invitations
--     USING (((invitation_token IS NOT NULL) AND (status = ANY (ARRAY['sent'::text, 'clicked'::text])) AND (expires_at > now())));
--   ALTER POLICY "Allow bootstrap operations" ON public.system_config
--     USING (((config_key = 'bootstrap_completed'::text) OR is_current_user_super_admin()))
--     WITH CHECK (((config_key = 'bootstrap_completed'::text) OR is_current_user_super_admin()));
