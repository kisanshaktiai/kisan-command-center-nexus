-- Intellectual property, group 3 of 4: agronomy knowledge tables (audit plan 3.6, SEC-11/SEC-15).
-- Before: readable by everyone, including the public key.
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
--   ALTER POLICY "crop_stage_graph_read_all" ON public.crop_stage_graph TO anon, authenticated USING (true);
--   ALTER POLICY "Allow read access to ETL standards" ON public.etl_standards TO public USING (true);
--   ALTER POLICY "direct_advisory_routes_read_all" ON public.direct_advisory_routes TO public USING (true);
--   ALTER POLICY "cultural_strategies_read_all" ON public.cultural_strategies TO public USING (true);
--   ALTER POLICY "canonical_hint_mapping_read" ON public.canonical_hint_mapping TO public USING (true);
--   ALTER POLICY "emergency_observation_codes_read_all" ON public.emergency_observation_codes TO public USING (true);
--   ALTER POLICY "variety_phenology_profile readable to all" ON public.variety_phenology_profile TO public USING (true);

ALTER POLICY "crop_stage_graph_read_all" ON public.crop_stage_graph TO authenticated
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "Allow read access to ETL standards" ON public.etl_standards TO authenticated
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "direct_advisory_routes_read_all" ON public.direct_advisory_routes TO authenticated
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "cultural_strategies_read_all" ON public.cultural_strategies TO authenticated
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "canonical_hint_mapping_read" ON public.canonical_hint_mapping TO authenticated
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "emergency_observation_codes_read_all" ON public.emergency_observation_codes TO authenticated
  USING ((SELECT public.has_platform_module('governance')));

ALTER POLICY "variety_phenology_profile readable to all" ON public.variety_phenology_profile TO authenticated
  USING ((SELECT public.has_platform_module('governance')));

