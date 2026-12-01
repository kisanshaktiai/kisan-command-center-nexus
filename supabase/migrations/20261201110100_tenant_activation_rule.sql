-- Tenant activation rule: a tenant becomes active only after the important onboarding
-- steps are saved (Company Profile, Billing Plan, Feature Selection). The other steps
-- (Branding, Users and Roles, Domain and White Label) are saved when done and never block.
--
-- Evidence (2026-12-01):
--  * 7 tenants are active, yet public.tenant_feature_entitlements has 0 rows: no tenant
--    ever went through Feature Selection before becoming active.
--  * A tenant could be made active from four places, none checking plan or features:
--    the wizard Go Live button, the tenant Edit dialog status list, Reactivate after a
--    Suspend of a trial tenant, and create_tenant_with_validation(p_status => 'active').
--  * update_workflow_progress() set a completed or cancelled workflow back to
--    'in_progress' whenever one of its steps changed.
--
-- Nothing is deleted. Already active tenants are not changed and stay active.
-- Each statement stands alone (no temp tables, no session settings).
--
-- Undo (reviewable, not run):
--   DROP TRIGGER trg_tenant_activation_guard ON public.tenants;
--   then re-create update_workflow_progress() from its previous definition and set
--   onboarding_step_templates.is_required back to true for every step.
--   The three new functions can stay; nothing else calls them.

-- 1. Which steps are needed to activate. review_and_go_live is the activation step itself.
UPDATE public.onboarding_step_templates
   SET is_required = (step_name IN ('company_profile', 'billing_plan', 'feature_selection', 'review_and_go_live')),
       updated_at  = now()
 WHERE is_required IS DISTINCT FROM (step_name IN ('company_profile', 'billing_plan', 'feature_selection', 'review_and_go_live'));

-- 2. Open workflows show the same flags (the wizard reads them from each step's step_data).
--    Only the is_required key is written; the trigger on onboarding_steps fires on
--    step_status changes only, so no workflow progress changes here.
UPDATE public.onboarding_steps s
   SET step_data = coalesce(s.step_data, '{}'::jsonb) || jsonb_build_object('is_required', tpl.is_required)
  FROM public.onboarding_step_templates tpl,
       public.onboarding_workflows w
 WHERE w.id = s.workflow_id
   AND coalesce(w.status, '') NOT IN ('completed', 'cancelled')
   AND tpl.step_name = s.step_name
   AND (s.step_data ->> 'is_required') IS DISTINCT FROM tpl.is_required::text;

-- 3. What is still missing before a tenant may be activated. Internal: not callable by app users.
CREATE OR REPLACE FUNCTION public.tenant_activation_missing(p_tenant_id uuid)
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_missing     text[] := ARRAY[]::text[];
  v_plan        text;
  v_workflow_id uuid;
BEGIN
  SELECT t.subscription_plan::text INTO v_plan
    FROM public.tenants t
   WHERE t.id = p_tenant_id;
  IF NOT FOUND THEN
    RETURN ARRAY['tenant_not_found'];
  END IF;

  -- The tenant's latest workflow that was not cancelled by a restart.
  SELECT w.id INTO v_workflow_id
    FROM public.onboarding_workflows w
   WHERE w.tenant_id = p_tenant_id
     AND coalesce(w.status, '') <> 'cancelled'
   ORDER BY w.created_at DESC
   LIMIT 1;

  IF v_workflow_id IS NULL THEN
    v_missing := array_append(v_missing, 'onboarding_not_started');
  ELSE
    v_missing := v_missing || coalesce((
      SELECT array_agg(tpl.step_name ORDER BY tpl.step_number)
        FROM public.onboarding_step_templates tpl
       WHERE tpl.is_required
         AND tpl.step_name <> 'review_and_go_live'
         AND NOT EXISTS (
               SELECT 1
                 FROM public.onboarding_steps s
                WHERE s.workflow_id = v_workflow_id
                  AND s.step_name   = tpl.step_name
                  AND s.step_status = 'completed')
    ), ARRAY[]::text[]);
  END IF;

  -- Checked on the tenant itself too, in case a step record says completed but nothing was saved.
  IF v_plan IS NULL AND NOT ('billing_plan' = ANY (v_missing)) THEN
    v_missing := array_append(v_missing, 'plan');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tenant_feature_entitlements e WHERE e.tenant_id = p_tenant_id)
     AND NOT ('feature_selection' = ANY (v_missing)) THEN
    v_missing := array_append(v_missing, 'features');
  END IF;

  RETURN v_missing;
END;
$$;

REVOKE ALL ON FUNCTION public.tenant_activation_missing(uuid) FROM PUBLIC, anon, authenticated;

-- 4. Read-only check for the SaaS Admin Portal (Go Live step).
CREATE OR REPLACE FUNCTION public.tenant_activation_readiness(p_tenant_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_missing text[];
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: super_admin required' USING ERRCODE = '42501';
  END IF;

  v_missing := public.tenant_activation_missing(p_tenant_id);

  RETURN jsonb_build_object(
    'ready', coalesce(array_length(v_missing, 1), 0) = 0,
    'missing', to_jsonb(v_missing),
    'required_steps', (
      SELECT coalesce(jsonb_agg(tpl.step_name ORDER BY tpl.step_number), '[]'::jsonb)
        FROM public.onboarding_step_templates tpl
       WHERE tpl.is_required
         AND tpl.step_name <> 'review_and_go_live')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.tenant_activation_readiness(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tenant_activation_readiness(uuid) TO authenticated, service_role;

-- 5. The one way to activate a tenant: checks, activates, closes onboarding, writes the audit log.
CREATE OR REPLACE FUNCTION public.activate_tenant(p_tenant_id uuid, p_note text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status      text;
  v_onboarded   boolean;
  v_missing     text[];
  v_workflow_id uuid;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: super_admin required' USING ERRCODE = '42501';
  END IF;

  SELECT t.status::text, coalesce(t.onboarding_completed, false)
    INTO v_status, v_onboarded
    FROM public.tenants t
   WHERE t.id = p_tenant_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'TENANT_NOT_FOUND', 'error', 'Tenant not found');
  END IF;
  IF v_status = 'suspended' THEN
    RETURN jsonb_build_object('success', false, 'code', 'TENANT_SUSPENDED',
                              'error', 'The tenant is suspended; use Reactivate');
  END IF;
  IF v_status IN ('cancelled', 'archived') THEN
    RETURN jsonb_build_object('success', false, 'code', 'TENANT_CLOSED',
                              'error', 'The tenant is cancelled or archived');
  END IF;
  IF v_status = 'active' AND v_onboarded THEN
    RETURN jsonb_build_object('success', true, 'already_active', true, 'tenant_id', p_tenant_id);
  END IF;

  v_missing := public.tenant_activation_missing(p_tenant_id);
  IF coalesce(array_length(v_missing, 1), 0) > 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'NOT_READY',
                              'error', 'Required onboarding steps are not saved yet',
                              'missing', to_jsonb(v_missing));
  END IF;

  UPDATE public.tenants
     SET status                  = 'active',
         activated_at            = coalesce(activated_at, now()),
         onboarding_completed    = true,
         onboarding_completed_at = coalesce(onboarding_completed_at, now()),
         updated_at              = now()
   WHERE id = p_tenant_id;

  SELECT w.id INTO v_workflow_id
    FROM public.onboarding_workflows w
   WHERE w.tenant_id = p_tenant_id
     AND coalesce(w.status, '') <> 'cancelled'
   ORDER BY w.created_at DESC
   LIMIT 1;

  -- Optional steps may still be open; onboarding is complete once the tenant is activated.
  UPDATE public.onboarding_workflows
     SET status       = 'completed',
         completed_at = coalesce(completed_at, now()),
         updated_at   = now()
   WHERE id = v_workflow_id;

  PERFORM public.log_admin_action(
    'tenant_activated',
    NULL,
    jsonb_build_object('tenant_id', p_tenant_id,
                       'previous_status', v_status,
                       'workflow_id', v_workflow_id,
                       'note', p_note)
  );

  RETURN jsonb_build_object('success', true, 'tenant_id', p_tenant_id, 'previous_status', v_status);
END;
$$;

REVOKE ALL ON FUNCTION public.activate_tenant(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.activate_tenant(uuid, text) TO authenticated, service_role;

-- 6. Guard: whatever screen or function sets status = 'active', a tenant that was never
--    activated must be ready first. A new tenant never starts as active.
--    Tenants that were activated before (activated_at set) can be reactivated as today.
CREATE OR REPLACE FUNCTION public.tg_tenant_activation_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_missing text[];
BEGIN
  IF NEW.status IS DISTINCT FROM 'active' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'A new tenant cannot start as active. It starts as trial and becomes active after onboarding (Go Live).'
      USING ERRCODE = 'P0001';
  END IF;

  IF OLD.status = 'active' OR OLD.activated_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  v_missing := public.tenant_activation_missing(NEW.id);
  IF coalesce(array_length(v_missing, 1), 0) > 0 THEN
    RAISE EXCEPTION 'Tenant is not ready to be activated. Not saved yet: %', array_to_string(v_missing, ', ')
      USING ERRCODE = 'P0001',
            HINT = 'Save Company Profile, Billing Plan and Feature Selection in Tenant Onboarding, then use Go Live.';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.tg_tenant_activation_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_tenant_activation_guard
  BEFORE INSERT OR UPDATE OF status ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION public.tg_tenant_activation_guard();

-- 7. Workflow progress: unchanged, except that a completed or cancelled workflow keeps its
--    status and completion time when one of its steps is saved later.
CREATE OR REPLACE FUNCTION public.update_workflow_progress()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
  v_completed int;
  v_total int;
begin
  -- Count completed steps
  select count(*) into v_completed
  from onboarding_steps
  where workflow_id = new.workflow_id
    and step_status = 'completed';

  -- Get total steps
  select total_steps into v_total
  from onboarding_workflows
  where id = new.workflow_id;

  -- Update workflow status & current step
  update onboarding_workflows
  set
    current_step = least(v_completed + 1, v_total),
    status = case
      when status in ('completed', 'cancelled') then status
      when v_completed = v_total then 'completed'
      else 'in_progress'
    end,
    completed_at = case
      when status in ('completed', 'cancelled') then completed_at
      when v_completed = v_total then now()
      else null
    end,
    updated_at = now()
  where id = new.workflow_id;

  return new;
end;
$function$;
