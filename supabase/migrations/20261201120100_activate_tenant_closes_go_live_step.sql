-- activate_tenant also completes the onboarding's Go Live step (review_and_go_live).
--
-- Why: from batch 12 the step-save function fix-advance-step refuses changes to a
-- cancelled or completed workflow. activate_tenant closes the workflow, and the wizard
-- then saves the Go Live step; that save would be refused. With the step completed here,
-- the wizard's save finds nothing to change and succeeds without writing.
--
-- Only the body of activate_tenant changes (one UPDATE added). Its grants stay as set by
-- 20261201110100_tenant_activation_rule. Nothing is deleted.
--
-- Undo (reviewable, not run): re-run the activate_tenant part of
-- 20261201110100_tenant_activation_rule.sql.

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

  -- The Go Live step is completed here, together with the activation, so the workflow
  -- is closed in one place. The wizard's own save of this step afterwards changes nothing.
  UPDATE public.onboarding_steps
     SET step_status  = 'completed',
         completed_at = coalesce(completed_at, now()),
         step_data    = coalesce(step_data, '{}'::jsonb) || jsonb_build_object('activated_at', now()),
         updated_at   = now()
   WHERE workflow_id = v_workflow_id
     AND step_name   = 'review_and_go_live'
     AND step_status IS DISTINCT FROM 'completed';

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
