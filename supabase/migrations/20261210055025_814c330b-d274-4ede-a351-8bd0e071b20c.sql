-- 1. exec_governance_count: backend only
CREATE OR REPLACE FUNCTION public.exec_governance_count(sql_text text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_count integer;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Forbidden: backend only' USING ERRCODE = '42501';
  END IF;
  IF sql_text !~* '^\s*select\s+count' OR sql_text ~* ';|insert\s|update\s|delete\s|drop\s|alter\s|create\s|grant\s|revoke\s|truncate\s' THEN
    RAISE EXCEPTION 'only single SELECT COUNT statements permitted';
  END IF;
  EXECUTE sql_text INTO v_count;
  RETURN v_count;
END $function$;
REVOKE EXECUTE ON FUNCTION public.exec_governance_count(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.exec_governance_count(text) TO service_role;

-- 2. master data: remove signed-in-only read rules (active rows stay public, admins keep full access)
DROP POLICY IF EXISTS "Authenticated users can read categories" ON public.master_product_categories;
DROP POLICY IF EXISTS "Authenticated users can read all companies" ON public.master_companies;

-- 3. product_views
DROP POLICY IF EXISTS "Anyone can track views" ON public.product_views;
CREATE POLICY "Track own or anonymous views" ON public.product_views
  FOR INSERT TO public
  WITH CHECK (user_id IS NULL OR user_id = (SELECT auth.uid()));

-- 4. internal reference tables: platform admins only
DROP POLICY IF EXISTS "Authenticated read efficacy updates" ON public.efficacy_updates;
CREATE POLICY "Platform admins read efficacy updates" ON public.efficacy_updates
  FOR SELECT TO authenticated USING ((SELECT public.is_admin_user()));

DROP POLICY IF EXISTS "Allow anon read" ON public.crop_vocabulary;
DROP POLICY IF EXISTS "Allow read for authenticated" ON public.crop_vocabulary;
CREATE POLICY "Platform admins read crop vocabulary" ON public.crop_vocabulary
  FOR SELECT TO authenticated USING ((SELECT public.is_admin_user()));

DROP POLICY IF EXISTS "allowlist readable by all" ON public.intent_semantic_class_allowlist;
CREATE POLICY "Platform admins read allowlist" ON public.intent_semantic_class_allowlist
  FOR SELECT TO authenticated USING ((SELECT public.is_admin_user()));

DROP POLICY IF EXISTS "intent_assertion_pattern_read_authenticated" ON public.intent_assertion_pattern;
CREATE POLICY "Platform admins read assertion patterns" ON public.intent_assertion_pattern
  FOR SELECT TO authenticated USING ((SELECT public.is_admin_user()));

DROP POLICY IF EXISTS "Public read access for intent_observation_mapping" ON public.intent_observation_mapping;
CREATE POLICY "Platform admins read intent observation mapping" ON public.intent_observation_mapping
  FOR SELECT TO authenticated USING ((SELECT public.is_admin_user()));

DROP POLICY IF EXISTS "gaps_auth_read" ON public.observation_vocabulary_gaps;
CREATE POLICY "Platform admins read vocabulary gaps" ON public.observation_vocabulary_gaps
  FOR SELECT TO authenticated USING ((SELECT public.is_admin_user()));

DROP POLICY IF EXISTS "ks_read_authenticated" ON public.knowledge_sources;
CREATE POLICY "Platform admins read knowledge sources" ON public.knowledge_sources
  FOR SELECT TO authenticated USING ((SELECT public.is_admin_user()));

DROP POLICY IF EXISTS "read_all" ON public.epidemiology_threshold_evidence;
CREATE POLICY "Platform admins read threshold evidence" ON public.epidemiology_threshold_evidence
  FOR SELECT TO authenticated USING ((SELECT public.is_admin_user()));

-- 5. scientific method list: platform admins and tenant team members
DROP POLICY IF EXISTS "sci_method_registry_read" ON public.sci_method_registry;
CREATE POLICY "Admins and tenant members read methods" ON public.sci_method_registry
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_admin_user())
    OR EXISTS (SELECT 1 FROM public.user_tenants ut WHERE ut.user_id = (SELECT auth.uid()) AND ut.is_active = true)
  );

-- 6. tenant-scoped environment data
DROP POLICY IF EXISTS "env_source_registry_read" ON public.env_source_registry;
CREATE POLICY "Admins and own tenant read sources" ON public.env_source_registry
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_admin_user())
    OR tenant_id IN (SELECT ut.tenant_id FROM public.user_tenants ut WHERE ut.user_id = (SELECT auth.uid()) AND ut.is_active = true)
  );

DROP POLICY IF EXISTS "Anyone can view weather forecasts" ON public.weather_forecasts;
CREATE POLICY "Admins and own tenant read forecasts" ON public.weather_forecasts
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_admin_user())
    OR (tenant_id IS NULL AND EXISTS (SELECT 1 FROM public.user_tenants ut WHERE ut.user_id = (SELECT auth.uid()) AND ut.is_active = true))
    OR tenant_id IN (SELECT ut.tenant_id FROM public.user_tenants ut WHERE ut.user_id = (SELECT auth.uid()) AND ut.is_active = true)
  );

-- 7. billing plans
DROP POLICY IF EXISTS "Users can view billing plans" ON public.billing_plans;
CREATE POLICY "View platform or own tenant billing plans" ON public.billing_plans
  FOR SELECT TO authenticated
  USING (
    tenant_id IS NULL
    OR tenant_id IN (SELECT ut.tenant_id FROM public.user_tenants ut WHERE ut.user_id = (SELECT auth.uid()) AND ut.is_active = true)
    OR (SELECT public.is_admin_user())
  );

-- 8. feature catalogue
DROP POLICY IF EXISTS "features_read_all" ON public.features;
CREATE POLICY "features_read_active" ON public.features
  FOR SELECT TO public USING (is_active = true);
CREATE POLICY "features_admin_read_all" ON public.features
  FOR SELECT TO authenticated USING ((SELECT public.is_admin_user()));

-- 9. community posts (unused today)
DROP POLICY IF EXISTS "Anyone can view posts" ON public.posts;
CREATE POLICY "Authors and admins view posts" ON public.posts
  FOR SELECT TO authenticated
  USING (farmer_id = (SELECT auth.uid()) OR (SELECT public.is_admin_user()));

DROP POLICY IF EXISTS "translations read" ON public.post_translations;
CREATE POLICY "Authors and admins view translations" ON public.post_translations
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_admin_user())
    OR EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_translations.post_id AND p.farmer_id = (SELECT auth.uid()))
  );

-- 10. public enquiries: only brand-new, unassigned, unscored leads
DROP POLICY IF EXISTS "Anyone can submit new leads" ON public.leads;
CREATE POLICY "Anyone can submit new leads" ON public.leads
  FOR INSERT TO anon
  WITH CHECK (
    status = 'new'
    AND assigned_to IS NULL
    AND created_by IS NULL
    AND converted_tenant_id IS NULL
    AND converted_at IS NULL
    AND coalesce(qualification_score, 0) = 0
    AND coalesce(lead_score, 0) = 0
    AND marketing_qualified IS NOT TRUE
    AND sales_qualified IS NOT TRUE
  );