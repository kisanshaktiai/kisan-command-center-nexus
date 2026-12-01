-- ============================================================================
-- Tenant features by plan: plan defaults, per-tenant entitlement, onboarding step.
-- Repo: kisan-command-center-nexus (SaaS Admin Portal). NOT APPLIED - review first.
-- No temp tables, no session settings. Only NEW objects, plus the onboarding step
-- list. No existing table, policy or function is changed.
--
-- Model (approved 2026-12-01):
--   plan defaults  -> public.tenant_plan_features        (what each tenant plan includes)
--   per tenant     -> public.tenant_feature_entitlements (what the SaaS admin allowed
--                     this tenant: plan defaults, add-ons, overrides, white-label level)
--   live switches  -> public.tenant_features (existing; read by the Tenant Portal and
--                     by the Farmer App's entitlement gate) is set to match.
-- A feature key is a boolean column of public.tenant_features.
--
-- Can affect:
--   SaaS Admin Portal: new page Billing > Plan Features; Tenant Onboarding gets a
--     "feature_selection" step after billing_plan for workflows started from now on
--     (an open workflow keeps its old steps until Restart).
--   Tenant Portal / Farmer App: nothing until a platform admin saves a tenant's
--     features in that step; then that tenant's tenant_features row is set to the
--     saved choices (Tenant Portal > organisation features; Farmer App menu gating).
-- ============================================================================

-- BLOCK 1: plan defaults.
CREATE TABLE IF NOT EXISTS public.tenant_plan_features (
  plan_key     public.subscription_plan NOT NULL,
  feature_key  text NOT NULL CHECK (feature_key ~ '^[a-z][a-z0-9_]{2,60}$'),
  enabled      boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (plan_key, feature_key)
);

ALTER TABLE public.tenant_plan_features ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tenant_plan_features FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.tenant_plan_features FROM authenticated;

CREATE POLICY tenant_plan_features_read ON public.tenant_plan_features
  FOR SELECT TO authenticated USING (public.is_admin_user());
CREATE POLICY tenant_plan_features_write ON public.tenant_plan_features
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- BLOCK 2: the approved starting matrix. tier 1 = from Kisan_Basic up, 2 = from
-- Shakti_Growth up, 3 = AI_Enterprise only, 9 = add-on (in no plan by default).
-- Editable afterwards in Billing > Plan Features.
INSERT INTO public.tenant_plan_features (plan_key, feature_key, enabled)
SELECT p.plan_key::public.subscription_plan, f.feature_key, f.tier <= p.tier
FROM (VALUES ('Kisan_Basic', 1), ('Shakti_Growth', 2), ('AI_Enterprise', 3)) AS p(plan_key, tier)
CROSS JOIN (VALUES
  ('farmer_management', 1), ('mobile_app', 1), ('ai_chat', 1), ('weather_forecast', 1),
  ('marketplace', 1), ('community_forum', 1), ('basic_analytics', 1),
  ('soil_testing', 2), ('satellite_imagery', 2), ('advanced_analytics', 2), ('custom_reports', 2),
  ('ecommerce', 2), ('inventory_management', 2), ('payment_gateway', 2), ('promo_enabled', 2), ('api_access', 2),
  ('predictive_analytics', 3), ('webhook_support', 3), ('third_party_integrations', 3),
  ('iot_integration', 3), ('drone_monitoring', 3), ('logistics_tracking', 3), ('white_label_mobile_app', 3),
  ('sms_notifications', 9), ('whatsapp_integration', 9), ('voice_calls', 9)
) AS f(feature_key, tier)
ON CONFLICT (plan_key, feature_key) DO NOTHING;

-- BLOCK 3: what the SaaS admin allowed each tenant.
CREATE TABLE IF NOT EXISTS public.tenant_feature_entitlements (
  tenant_id          uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE RESTRICT,
  plan_key           public.subscription_plan,
  features           jsonb NOT NULL DEFAULT '{}'::jsonb,
  white_label_level  text NOT NULL DEFAULT 'none' CHECK (white_label_level IN ('none', 'branding', 'full')),
  updated_by         uuid,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tenant_feature_entitlements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tenant_feature_entitlements FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.tenant_feature_entitlements FROM authenticated;

-- Read: platform admins, and the tenant's own members (so the Tenant Portal can show
-- what is in the plan). Write: only through the function below.
CREATE POLICY tenant_feature_entitlements_read ON public.tenant_feature_entitlements
  FOR SELECT TO authenticated
  USING (public.is_admin_user() OR public.has_tenant_access(tenant_id));

-- BLOCK 4: save a tenant's features. Platform admin (or service role) only.
CREATE OR REPLACE FUNCTION public.set_tenant_feature_entitlements(
  p_tenant_id uuid,
  p_features jsonb,
  p_white_label_level text DEFAULT 'none'
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_plan  public.subscription_plan;
  v_clean jsonb;
  v_set   text;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: platform admin required' USING ERRCODE = '42501';
  END IF;

  IF p_white_label_level IS NULL OR p_white_label_level NOT IN ('none', 'branding', 'full') THEN
    RAISE EXCEPTION 'Invalid white-label level' USING ERRCODE = '22023';
  END IF;

  SELECT t.subscription_plan INTO v_plan FROM public.tenants t WHERE t.id = p_tenant_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tenant not found' USING ERRCODE = 'P0002';
  END IF;

  -- Only real switches of tenant_features are kept; a switch not sent is off.
  SELECT coalesce(jsonb_object_agg(c.column_name, coalesce(p_features -> (c.column_name::text) = 'true'::jsonb, false)), '{}'::jsonb)
  INTO v_clean
  FROM information_schema.columns c
  WHERE c.table_schema = 'public' AND c.table_name = 'tenant_features' AND c.data_type = 'boolean';

  -- The white-label switch follows the level.
  v_clean := v_clean || jsonb_build_object('white_label_mobile_app', p_white_label_level = 'full');

  INSERT INTO public.tenant_feature_entitlements (tenant_id, plan_key, features, white_label_level, updated_by)
  VALUES (p_tenant_id, v_plan, v_clean, p_white_label_level, auth.uid())
  ON CONFLICT (tenant_id) DO UPDATE
    SET plan_key = EXCLUDED.plan_key,
        features = EXCLUDED.features,
        white_label_level = EXCLUDED.white_label_level,
        updated_by = EXCLUDED.updated_by,
        updated_at = now();

  -- The live switches are set to match.
  INSERT INTO public.tenant_features (tenant_id) VALUES (p_tenant_id)
  ON CONFLICT (tenant_id) DO NOTHING;

  SELECT string_agg(format('%I = %L::boolean', e.key, e.value), ', ')
  INTO v_set
  FROM jsonb_each_text(v_clean) e;

  EXECUTE format('UPDATE public.tenant_features SET %s, updated_at = now() WHERE tenant_id = $1', v_set)
  USING p_tenant_id;

  PERFORM public.log_admin_action(
    'tenant_feature_entitlements_set'::varchar,
    NULL,
    jsonb_build_object('tenant_id', p_tenant_id, 'plan', v_plan,
                       'white_label_level', p_white_label_level, 'features', v_clean)
  );

  RETURN jsonb_build_object('success', true, 'tenant_id', p_tenant_id, 'plan', v_plan,
                            'white_label_level', p_white_label_level, 'features', v_clean);
END;
$function$;

REVOKE ALL ON FUNCTION public.set_tenant_feature_entitlements(uuid, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_tenant_feature_entitlements(uuid, jsonb, text) TO authenticated, service_role;

-- BLOCK 5: onboarding step list. feature_selection goes after billing_plan:
-- 1 company_profile, 2 branding, 3 users_and_roles, 4 billing_plan,
-- 5 feature_selection, 6 domain_and_whitelabel, 7 review_and_go_live.
UPDATE public.onboarding_step_templates SET step_number = 7, updated_at = now()
WHERE version = 1 AND step_name = 'review_and_go_live' AND step_number = 6;

UPDATE public.onboarding_step_templates SET step_number = 6, updated_at = now()
WHERE version = 1 AND step_name = 'domain_and_whitelabel' AND step_number = 5;

INSERT INTO public.onboarding_step_templates (version, step_number, step_name, help_text, default_data, validation_schema, is_required)
SELECT 1, 5, 'feature_selection',
       'Features start from the tenant''s plan. Adjust them for this tenant.',
       b.default_data, b.validation_schema, true
FROM public.onboarding_step_templates b
WHERE b.version = 1 AND b.step_name = 'billing_plan'
  AND NOT EXISTS (SELECT 1 FROM public.onboarding_step_templates x WHERE x.version = 1 AND x.step_name = 'feature_selection');

-- VERIFY:
--   SELECT plan_key, count(*) FILTER (WHERE enabled) FROM public.tenant_plan_features GROUP BY 1;  -- 7 / 16 / 23
--   SELECT step_number, step_name FROM public.onboarding_step_templates ORDER BY 1;                -- 7 steps
--
-- ROLLBACK:
--   UPDATE public.onboarding_step_templates SET step_number = 105 WHERE version = 1 AND step_name = 'feature_selection';
--   UPDATE public.onboarding_step_templates SET step_number = 5 WHERE version = 1 AND step_name = 'domain_and_whitelabel';
--   UPDATE public.onboarding_step_templates SET step_number = 6 WHERE version = 1 AND step_name = 'review_and_go_live';
--   (start-onboarding-workflow reads every template row, so to stop the step being
--    created also set its version to 0: UPDATE ... SET version = 0 WHERE step_name = 'feature_selection';)
--   REVOKE EXECUTE ON FUNCTION public.set_tenant_feature_entitlements(uuid, jsonb, text) FROM authenticated;
--   The two tables can stay unused.
