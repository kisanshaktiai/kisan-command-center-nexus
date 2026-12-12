-- SUPERSEDED 2026-12-01 - DO NOT RUN. Replaced by 20261201130100..130400 (platform staff read only).
-- This draft only moved the tables from the public key to every signed-in user, which still
-- lets every Tenant Portal user read them. Kept for the record.

-- ============================================================================
-- SEC-11 / SEC-15 (step 1): stop the PUBLIC key from reading the decision-brain
-- intellectual property and the farm-location forecast table.
-- Repo: kisan-command-center-nexus. NOT APPLIED - review, run ONE statement, re-test
-- the Farmer App, then the next. This is the highest-care change in this batch.
--
-- Demonstrated on 2026-11-29 as the anon role: 2,267 decision_rules, 420
-- hypothesis_master, 940 hypothesis_conditions, 2,629 observation_master and
-- 92,589 weather_forecasts rows are readable with only the public key.
--
-- What each statement does: the policy stays (same name, same predicate); only
-- the role list changes from anon/public to authenticated. Signed-in users (the
-- SaaS Admin consoles) keep reading exactly as today. Edge functions use the
-- service role and are not affected by policies.
--
-- Checked on 2026-11-29: the Farmer App BROWSER code (always the anon role) does
-- not query any table below; the Tenant Portal does not either. Tables the Farmer
-- App browser DOES read are deliberately NOT in this file: crop_stage_master,
-- disease_risk_model, variety_resistance, weather_current.
--
-- Can affect (re-test after EACH statement):
--   Farmer App: AI chat (land chat and general chat), crop schedule generation and
--     stage display, proactive alerts, weather screen, Farm Today card.
--   SaaS Admin Portal: Rules Console, Rule Review, Hypothesis Console, Observation
--     Console, Safety & Regulatory (must still load when signed in).
-- Four SECURITY INVOKER functions executable by anon read some of these tables
-- (fn_effective_rules, fn_resolve_recommendations, fn_resolve_stage_v,
-- fn_variety_resistance_modifier). No browser code calls them directly; if any
-- Farmer App screen fails after a statement, roll that one statement back.
-- ============================================================================

ALTER POLICY "Allow anon read" ON public.hypothesis_master TO authenticated;

ALTER POLICY "Allow anon read" ON public.hypothesis_conditions TO authenticated;

ALTER POLICY "Allow anon read" ON public.hypothesis_contradictions TO authenticated;

ALTER POLICY "Allow anon read" ON public.hypothesis_metrics TO authenticated;

ALTER POLICY "Allow anon read" ON public.hypothesis_rule_mapping TO authenticated;

ALTER POLICY "Anyone can read active decision rules" ON public.decision_rules TO authenticated;

ALTER POLICY "Public read access for intent_observation_mapping" ON public.intent_observation_mapping TO authenticated;

ALTER POLICY "Public read access for intent_translations" ON public.intent_translations TO authenticated;

ALTER POLICY "Public read access for observation_master" ON public.observation_master TO authenticated;

ALTER POLICY "observation_aliases_read_all" ON public.observation_aliases TO authenticated;

ALTER POLICY "Public read access for observation_translations" ON public.observation_translations TO authenticated;

ALTER POLICY "Public read access for observation_intent_master" ON public.observation_intent_master TO authenticated;

ALTER POLICY "crop_stage_graph_read_all" ON public.crop_stage_graph TO authenticated;

ALTER POLICY "Allow read access to ETL standards" ON public.etl_standards TO authenticated;

ALTER POLICY "direct_advisory_routes_read_all" ON public.direct_advisory_routes TO authenticated;

ALTER POLICY "cultural_strategies_read_all" ON public.cultural_strategies TO authenticated;

ALTER POLICY "canonical_hint_mapping_read" ON public.canonical_hint_mapping TO authenticated;

ALTER POLICY "emergency_observation_codes_read_all" ON public.emergency_observation_codes TO authenticated;

ALTER POLICY "variety_phenology_profile readable to all" ON public.variety_phenology_profile TO authenticated;

ALTER POLICY "Anyone can view weather forecasts" ON public.weather_forecasts TO authenticated;

-- VERIFY (acts as anon inside a read-only transaction that is rolled back; expect 0 or
-- "permission denied" for each table):
--   BEGIN READ ONLY; SET LOCAL ROLE anon;
--   SELECT (SELECT count(*) FROM public.decision_rules) AS rules,
--          (SELECT count(*) FROM public.hypothesis_master) AS hypotheses,
--          (SELECT count(*) FROM public.weather_forecasts) AS forecasts;
--   ROLLBACK;
--
-- ROLLBACK (per policy) - restores the previous role list:
--   ALTER POLICY "Allow anon read" ON public.hypothesis_master TO anon;
--   ALTER POLICY "Allow anon read" ON public.hypothesis_conditions TO anon;
--   ALTER POLICY "Allow anon read" ON public.hypothesis_contradictions TO anon;
--   ALTER POLICY "Allow anon read" ON public.hypothesis_metrics TO anon;
--   ALTER POLICY "Allow anon read" ON public.hypothesis_rule_mapping TO anon;
--   ALTER POLICY "Anyone can read active decision rules" ON public.decision_rules TO public;
--   ALTER POLICY "Public read access for intent_observation_mapping" ON public.intent_observation_mapping TO public;
--   ALTER POLICY "Public read access for intent_translations" ON public.intent_translations TO public;
--   ALTER POLICY "Public read access for observation_master" ON public.observation_master TO public;
--   ALTER POLICY "observation_aliases_read_all" ON public.observation_aliases TO public;
--   ALTER POLICY "Public read access for observation_translations" ON public.observation_translations TO public;
--   ALTER POLICY "Public read access for observation_intent_master" ON public.observation_intent_master TO public;
--   ALTER POLICY "crop_stage_graph_read_all" ON public.crop_stage_graph TO anon, authenticated;
--   ALTER POLICY "Allow read access to ETL standards" ON public.etl_standards TO public;
--   ALTER POLICY "direct_advisory_routes_read_all" ON public.direct_advisory_routes TO public;
--   ALTER POLICY "cultural_strategies_read_all" ON public.cultural_strategies TO public;
--   ALTER POLICY "canonical_hint_mapping_read" ON public.canonical_hint_mapping TO public;
--   ALTER POLICY "emergency_observation_codes_read_all" ON public.emergency_observation_codes TO public;
--   ALTER POLICY "variety_phenology_profile readable to all" ON public.variety_phenology_profile TO public;
--   ALTER POLICY "Anyone can view weather forecasts" ON public.weather_forecasts TO public;
