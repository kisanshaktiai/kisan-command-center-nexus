-- Intellectual property, group 2 of 4: decision rules, observation and intent tables (audit plan 3.6, SEC-11/SEC-15).
-- Before: readable by everyone (role public), including the public key.
-- decision_rules keeps its existing condition (active rules only); the staff check is added to it.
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
--   ALTER POLICY "Anyone can read active decision rules" ON public.decision_rules TO public USING ((is_active = true));
--   ALTER POLICY "Public read access for intent_observation_mapping" ON public.intent_observation_mapping TO public USING (true);
--   ALTER POLICY "Public read access for intent_translations" ON public.intent_translations TO public USING (true);
--   ALTER POLICY "Public read access for observation_master" ON public.observation_master TO public USING (true);
--   ALTER POLICY "observation_aliases_read_all" ON public.observation_aliases TO public USING (true);
--   ALTER POLICY "Public read access for observation_translations" ON public.observation_translations TO public USING (true);
--   ALTER POLICY "Public read access for observation_intent_master" ON public.observation_intent_master TO public USING (true);

ALTER POLICY "Anyone can read active decision rules" ON public.decision_rules TO authenticated
  USING ((is_active = true) AND (SELECT public.has_platform_module('governance')));

ALTER POLICY "Public read access for intent_observation_mapping" ON public.intent_observation_mapping TO authenticated
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "Public read access for intent_translations" ON public.intent_translations TO authenticated
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "Public read access for observation_master" ON public.observation_master TO authenticated
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "observation_aliases_read_all" ON public.observation_aliases TO authenticated
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "Public read access for observation_translations" ON public.observation_translations TO authenticated
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "Public read access for observation_intent_master" ON public.observation_intent_master TO authenticated
  USING ((SELECT public.has_platform_module('governance')));

