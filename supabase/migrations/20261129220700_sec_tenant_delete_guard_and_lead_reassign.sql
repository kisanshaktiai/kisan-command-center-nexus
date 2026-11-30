-- ============================================================================
-- DATA-03 / SEC-16 (containment) and SEC-09 (first function).
-- Repo: kisan-command-center-nexus. NOT APPLIED - review, run one block at a time.
-- ============================================================================

-- BLOCK 1 + 2 (DATA-03): a tenant is never deleted (platform rule, confirmed by the
-- owner 2026-11-30). Disabling a tenant is done by status: suspend / reactivate
-- (suspend_tenant, reactivate_tenant), cancelled, archived (archive_tenant_data).
-- Deleting a tenants row would cascade through 110 foreign keys (farmers, lands,
-- invoices, audit rows), so the database refuses every DELETE on tenants, from
-- every role and every app. Nothing is deleted by this change.
-- Revised 2026-11-30: the first draft allowed deletion once a tenant was archived;
-- that broke the rule and is removed.
-- Can affect: create-tenant-with-admin used to delete a half-created tenant when a
-- later step failed; its revised version (fix batch 6) closes it instead (status
-- cancelled, name freed) and MUST be deployed before this block runs. The legacy
-- deployed function tenant-data-api loses the ability to delete a tenant, which is
-- the intent. No browser code in the three apps deletes tenants (checked 2026-11-30).
-- Re-test: Tenant Management list, create, suspend, reactivate.
CREATE OR REPLACE FUNCTION public.tg_block_tenant_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  RAISE EXCEPTION 'Tenants are never deleted. Suspend, cancel or archive tenant % instead.', OLD.id
    USING ERRCODE = '42501';
END;
$function$;

CREATE TRIGGER trg_block_tenant_delete
  BEFORE DELETE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_tenant_delete();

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
--   ALTER TABLE public.tenants DISABLE TRIGGER trg_block_tenant_delete;   -- a deliberate, visible act
--   reassign_lead: re-run CREATE OR REPLACE without the IF ... END IF block.
--   GRANT EXECUTE ON FUNCTION public.mark_invitation_accepted(text) TO authenticated;  (and the other two)
