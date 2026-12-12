-- ============================================================================
-- A tenant cannot switch on a feature the SaaS admin has not allowed.
-- Repo: kisan-command-center-nexus. NOT APPLIED - review first. Run only after
-- 20261201090100 and after the Tenant Portal re-test below is planned.
--
-- Today a tenant admin can turn on any switch in their own tenant_features row
-- (policies tenant_admins_can_insert_features / tenant_admins_can_update_features
-- and the function upsert_tenant_features). Nothing existing is changed or removed;
-- one trigger is added.
--
-- Rule: for a caller who is not a platform admin, a switch may be ON only if the
-- tenant's entitlement (tenant_feature_entitlements.features) has it ON. Switching
-- OFF is always allowed. A tenant with NO entitlement row yet is not restricted, so
-- existing tenants behave exactly as today until a platform admin saves their
-- features in onboarding. The service role and database jobs (auth.uid() is null)
-- are not restricted.
--
-- Can affect: Tenant Portal > organisation features (saving with a feature outside
-- the entitlement is refused with "not in your plan"), only for tenants whose
-- features were saved by a platform admin. Farmer App: none directly.
-- Re-test: in the Tenant Portal, as a tenant admin of such a tenant, switch an
-- allowed feature off and on (works) and try one that is not allowed (refused).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.tg_guard_tenant_features_entitlement()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_allowed jsonb;
  v_blocked text;
BEGIN
  IF auth.uid() IS NULL OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  SELECT e.features INTO v_allowed
  FROM public.tenant_feature_entitlements e
  WHERE e.tenant_id = NEW.tenant_id;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  SELECT string_agg(n.key, ', ' ORDER BY n.key)
  INTO v_blocked
  FROM jsonb_each(to_jsonb(NEW)) n
  WHERE n.value = 'true'::jsonb
    AND coalesce(v_allowed -> n.key, 'false'::jsonb) <> 'true'::jsonb;

  IF v_blocked IS NOT NULL THEN
    RAISE EXCEPTION 'Not in your plan: %', v_blocked USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.tg_guard_tenant_features_entitlement() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_guard_tenant_features_entitlement
  BEFORE INSERT OR UPDATE ON public.tenant_features
  FOR EACH ROW EXECUTE FUNCTION public.tg_guard_tenant_features_entitlement();

-- ROLLBACK:
--   ALTER TABLE public.tenant_features DISABLE TRIGGER trg_guard_tenant_features_entitlement;
