-- Intellectual property, group 1 of 4: hypothesis tables (audit plan 3.6, SEC-11/SEC-15).
-- Before: readable with the public key (anon) and by any signed-in user.
--
-- Who can read: platform staff whose role includes the Governance module (the Rules,
-- Hypothesis, Observation, Safety and Rule Review consoles live under /governance).
-- Owners (super_admin) always pass. Farmers, tenant users and the public key cannot read.
--
-- Evidence (2026-12-01):
--  * Farmer App, branches living-farm-ui (0d77985) and kisanshakti-ai-update (f0ff770):
--    no browser code (src/) reads these tables; its edge functions read them with the
--    service role, which row-level security does not limit (no function reads them with
--    the public key or with the caller's token).
--  * Tenant Portal (local-update-1208) and kisan-shakti-hub: no code reads these tables.
--  * SaaS Admin Portal: read by the governance consoles as a signed-in admin, and by the
--    governance-audit function with the caller's token (super admin only).
--  * Every view over these tables runs with the caller's rights (security_invoker), so the
--    views are narrowed with the tables. Three functions that read them with the caller's
--    rights (fn_effective_rules, fn_resolve_recommendations, fn_resolve_stage_v) are called
--    by no app and no database function; they now return nothing to the public key.
-- Not verified: the separate pipeline repos (NDVI, soil, agri-data); as server jobs they are
-- expected to use the service role.
--
-- Each statement changes one existing policy in place (ALTER POLICY). Nothing is dropped.
--
-- Undo (reviewable, not run):
--   ALTER POLICY "Allow anon read" ON public.hypothesis_master TO anon USING (true);
--   ALTER POLICY "Allow read for authenticated" ON public.hypothesis_master USING (true);
--   ALTER POLICY "Allow anon read" ON public.hypothesis_conditions TO anon USING (true);
--   ALTER POLICY "Allow read for authenticated" ON public.hypothesis_conditions USING (true);
--   ALTER POLICY "Allow anon read" ON public.hypothesis_contradictions TO anon USING (true);
--   ALTER POLICY "Allow read for authenticated" ON public.hypothesis_contradictions USING (true);
--   ALTER POLICY "Allow anon read" ON public.hypothesis_metrics TO anon USING (true);
--   ALTER POLICY "Allow read for authenticated" ON public.hypothesis_metrics USING (true);
--   ALTER POLICY "Allow anon read" ON public.hypothesis_rule_mapping TO anon USING (true);
--   ALTER POLICY "Allow read for authenticated" ON public.hypothesis_rule_mapping USING (true);

ALTER POLICY "Allow anon read" ON public.hypothesis_master TO authenticated
  USING ((SELECT public.has_platform_module('governance')));
ALTER POLICY "Allow read for authenticated" ON public.hypothesis_master
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "Allow anon read" ON public.hypothesis_conditions TO authenticated
  USING ((SELECT public.has_platform_module('governance')));
ALTER POLICY "Allow read for authenticated" ON public.hypothesis_conditions
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "Allow anon read" ON public.hypothesis_contradictions TO authenticated
  USING ((SELECT public.has_platform_module('governance')));
ALTER POLICY "Allow read for authenticated" ON public.hypothesis_contradictions
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "Allow anon read" ON public.hypothesis_metrics TO authenticated
  USING ((SELECT public.has_platform_module('governance')));
ALTER POLICY "Allow read for authenticated" ON public.hypothesis_metrics
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "Allow anon read" ON public.hypothesis_rule_mapping TO authenticated
  USING ((SELECT public.has_platform_module('governance')));
ALTER POLICY "Allow read for authenticated" ON public.hypothesis_rule_mapping
  USING ((SELECT public.has_platform_module('governance')));

