-- ============================================================================
-- DATA-03 / SEC-16 (containment) and SEC-09 (first function).
-- Repo: kisan-command-center-nexus. NOT APPLIED - review, run one block at a time.
-- ============================================================================

-- BLOCK 1 + 2 (DATA-03): deleting a tenants row cascades through 110 foreign keys
-- (farmers, lands, invoices, audit rows). A tenant can now be deleted only after it
-- has been archived (status = 'archived'), which is the lifecycle the portal already
-- follows (suspend -> archive). Nothing is deleted by this change.
-- Can affect: any code path that hard-deletes a live tenant - none is in use in the
-- SaaS Admin Portal (its delete button is a stub) and the Tenant Portal never sends a
-- tenant delete (checked 2026-11-29). The deployed tenant-data-api function loses
-- the ability to delete a live tenant, which is the intent.
-- Re-test: Tenant Management list, create, suspend, reactivate.
CREATE OR REPLACE FUNCTION public.tg_block_live_tenant_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF OLD.status::text IS DISTINCT FROM 'archived' THEN
    RAISE EXCEPTION 'Tenant % cannot be deleted while its status is %. Archive it first.', OLD.id, OLD.status
      USING ERRCODE = '42501';
  END IF;
  RETURN OLD;
END;
$function$;

CREATE TRIGGER trg_block_live_tenant_delete
  BEFORE DELETE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_live_tenant_delete();

-- BLOCK 3 (SEC-09): reassign_lead could be called by ANY signed-in user of any app
-- for any lead. This is the live body with one check added at the top (same pattern
-- as the KS-003 tenant-lifecycle guard): only an active platform admin, or the
-- service role, may reassign.
-- Can affect: SaaS Admin Portal > Lead Management > reassign lead
-- (src/services/EnhancedLeadService.ts:233). Re-test: reassign one lead.
CREATE OR REPLACE FUNCTION public.reassign_lead(p_lead_id uuid, p_new_admin_id uuid, p_reason text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_old_admin_id uuid;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' AND NOT public.is_authenticated_admin() THEN
    RAISE EXCEPTION 'Forbidden: platform admin required' USING ERRCODE = '42501';
  END IF;

  -- Get current assignment
  SELECT assigned_to INTO v_old_admin_id
  FROM public.leads
  WHERE id = p_lead_id;

  -- Update lead assignment
  UPDATE public.leads
  SET assigned_to = p_new_admin_id,
      assigned_at = now(),
      updated_at = now()
  WHERE id = p_lead_id;

  -- Log the reassignment
  INSERT INTO public.lead_assignments (lead_id, assigned_from, assigned_to, assignment_type, assignment_reason)
  VALUES (p_lead_id, v_old_admin_id, p_new_admin_id, 'reassign', COALESCE(p_reason, 'Manual reassignment'));

  RETURN true;
END;
$function$;

-- BLOCK 4 (SEC-09): the three invitation-state functions have no caller in any of
-- the three codebases' browser code (checked 2026-11-29); edge functions use the
-- service role. Browser roles lose EXECUTE; the functions stay.
REVOKE EXECUTE ON FUNCTION public.mark_invitation_accepted(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.mark_invitation_clicked(text)  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.mark_invite_used(text)         FROM PUBLIC, anon, authenticated;

-- ROLLBACK:
--   DROP TRIGGER trg_block_live_tenant_delete ON public.tenants;   -- (new object from this file)
--   reassign_lead: re-run CREATE OR REPLACE without the IF ... END IF block.
--   GRANT EXECUTE ON FUNCTION public.mark_invitation_accepted(text) TO authenticated;  (and the other two)
