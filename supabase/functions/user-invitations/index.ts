import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.51.0';
import { requireSuperAdmin, withCors, auditAdminAction, guardLastSuperAdmin } from "../_shared/requireSuperAdmin.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ============= INLINED VALIDATION LOGIC (from validate-user-invitation) =============

interface ValidationRequest {
  email: string;
  tenantId?: string;
  invitationType: 'admin' | 'user';
  role: string;
}

interface ValidationResponse {
  isValid: boolean;
  exists: boolean;
  userId?: string;
  issues: string[];
  existingRoles: {
    isAdmin: boolean;
    isTenantUser: boolean;
    tenantIds: string[];
  };
  pendingInvites: {
    hasAdminInvite: boolean;
    hasUserInvite: boolean;
    tenantIds: string[];
  };
  normalizedEmail: string;
}

/**
 * Enhanced email validation with regex and disposable email detection
 */
function validateEmailFormat(email: string): { isValid: boolean; error?: string } {
  const normalizedEmail = email.toLowerCase().trim();
  
  if (!normalizedEmail || normalizedEmail.length === 0) {
    return { isValid: false, error: 'Email is required' };
  }
  
  // Enhanced RFC 5322 compliant email regex
  const emailRegex = /^(?:[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*|"(?:[\x01-\x08\x0b\x0c\x0e-\x1f\x21\x23-\x5b\x5d-\x7f]|\\[\x01-\x09\x0b\x0c\x0e-\x7f])*")@(?:(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?|\[(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?|[a-z0-9-]*[a-z0-9]:(?:[\x01-\x08\x0b\x0c\x0e-\x1f\x21-\x5a\x53-\x7f]|\\[\x01-\x09\x0b\x0c\x0e-\x7f])+)\])$/;
  
  if (!emailRegex.test(normalizedEmail)) {
    return { isValid: false, error: 'Invalid email format' };
  }
  
  if (normalizedEmail.length > 255) {
    return { isValid: false, error: 'Email address is too long (max 255 characters)' };
  }
  
  const disposableDomains = [
    'tempmail.com', 'throwaway.email', '10minutemail.com', 'guerrillamail.com',
    'mailinator.com', 'trashmail.com', 'fakeinbox.com', 'temp-mail.org'
  ];
  
  const domain = normalizedEmail.split('@')[1];
  if (disposableDomains.includes(domain)) {
    return { isValid: false, error: 'Disposable email addresses are not allowed' };
  }
  
  return { isValid: true };
}

/**
 * Comprehensive validation function (inlined from validate-user-invitation)
 */
async function validateInvitation(
  supabase: any,
  request: ValidationRequest
): Promise<ValidationResponse> {
  const issues: string[] = [];
  const normalizedEmail = request.email.toLowerCase().trim();
  
  console.log('[user-invitations:validate] Validating:', {
    email: normalizedEmail,
    type: request.invitationType,
    tenantId: request.tenantId
  });
  
  // Step 1: Email format validation
  const emailValidation = validateEmailFormat(request.email);
  if (!emailValidation.isValid) {
    issues.push(emailValidation.error!);
    return {
      isValid: false,
      exists: false,
      issues,
      existingRoles: { isAdmin: false, isTenantUser: false, tenantIds: [] },
      pendingInvites: { hasAdminInvite: false, hasUserInvite: false, tenantIds: [] },
      normalizedEmail
    };
  }
  
  // Step 2: Check auth.users for existing user using Auth Admin API
  let userId: string | undefined;
  let exists = false;
  
  try {
    const { data: authData, error: authError } = await supabase.auth.admin.listUsers();
    
    if (authError) {
      console.error('[user-invitations:validate] Error checking auth.users:', authError);
    } else if (authData?.users) {
      const authUser = authData.users.find((u: any) => u.email?.toLowerCase() === normalizedEmail);
      userId = authUser?.id;
      exists = !!authUser;
    }
  } catch (error) {
    console.error('[user-invitations:validate] Exception checking auth users:', error);
  }
  
  console.log('[user-invitations:validate] Auth user check:', { exists, userId });
  
  // Step 3: Check admin_users table
  let isAdmin = false;
  if (exists && userId) {
    const { data: adminUser } = await supabase
      .from('admin_users')
      .select('id')
      .eq('id', userId)
      .eq('is_active', true)
      .single();
    
    isAdmin = !!adminUser;
    console.log('[user-invitations:validate] Admin check:', { isAdmin });
  }
  
  // Step 4: Check user_tenants for tenant relationships
  const tenantIds: string[] = [];
  let isTenantUser = false;
  
  if (exists && userId) {
    const { data: userTenants } = await supabase
      .from('user_tenants')
      .select('tenant_id')
      .eq('user_id', userId)
      .eq('is_active', true);
    
    if (userTenants && userTenants.length > 0) {
      isTenantUser = true;
      tenantIds.push(...userTenants.map((ut: any) => ut.tenant_id));
    }
    
    console.log('[user-invitations:validate] Tenant relationships:', { count: tenantIds.length });
  }
  
  // Step 5: Check pending admin invitations
  const { data: adminInvites } = await supabase
    .from('admin_invites')
    .select('id, status, expires_at')
    .eq('email', normalizedEmail)
    .in('status', ['pending', 'sent']);
  
  const hasActiveAdminInvite = adminInvites && adminInvites.length > 0 && 
    adminInvites.some((invite: any) => new Date(invite.expires_at) > new Date());
  
  console.log('[user-invitations:validate] Admin invites:', { 
    count: adminInvites?.length || 0,
    hasActive: hasActiveAdminInvite 
  });
  
  // Step 6: Check pending user invitations
  const { data: userInvites } = await supabase
    .from('user_invitations')
    .select('id, tenant_id, status, expires_at')
    .eq('email', normalizedEmail)
    .in('status', ['pending', 'sent']);
  
  const activeUserInvites = userInvites?.filter((invite: any) => 
    new Date(invite.expires_at) > new Date()
  ) || [];
  
  const userInviteTenantIds = activeUserInvites.map((invite: any) => invite.tenant_id);
  const hasActiveUserInvite = activeUserInvites.length > 0;
  
  console.log('[user-invitations:validate] User invites:', { 
    count: activeUserInvites.length,
    tenants: userInviteTenantIds 
  });
  
  // Step 7: Validation rules based on invitation type
  if (request.invitationType === 'admin') {
    if (exists) {
      issues.push('This email already has an account. Admin invites are only for new users.');
    }
    if (hasActiveAdminInvite) {
      issues.push('An active admin invitation already exists for this email');
    }
    if (isTenantUser) {
      issues.push('This email is already associated with a tenant. Cannot invite as admin.');
    }
  } else {
    if (!request.tenantId) {
      issues.push('Tenant ID is required for user invitations');
    }
    if (isAdmin) {
      issues.push('This email belongs to an admin user. Cannot invite as a team member.');
    }
    if (hasActiveAdminInvite) {
      issues.push('This email has a pending admin invitation. Cannot invite as a team member.');
    }
    if (request.tenantId && tenantIds.includes(request.tenantId)) {
      issues.push('User is already a member of this tenant');
    }
    if (request.tenantId && userInviteTenantIds.includes(request.tenantId)) {
      issues.push('An active invitation already exists for this email in this tenant');
    }
  }
  
  const isValid = issues.length === 0;
  
  console.log('[user-invitations:validate] Validation result:', { 
    isValid, 
    issuesCount: issues.length 
  });
  
  return {
    isValid,
    exists,
    userId,
    issues,
    existingRoles: {
      isAdmin,
      isTenantUser,
      tenantIds
    },
    pendingInvites: {
      hasAdminInvite: hasActiveAdminInvite,
      hasUserInvite: hasActiveUserInvite,
      tenantIds: userInviteTenantIds
    },
    normalizedEmail
  };
}

// ============= MAIN HANDLER =============

function generateInviteToken(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log(`[user-invitations] ${req.method} ${req.url}`);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    const url = new URL(req.url);
    let action = url.searchParams.get('action');
    let invitationType = url.searchParams.get('invitation_type') || 'admin';

    // Handle body data for POST requests
    let body: any = {};
    if (req.method === 'POST') {
      body = await req.json();
      action = body.action || action;
      invitationType = body.invitation_type || invitationType;
    }

    console.log(`[user-invitations] action: ${action}, type: ${invitationType}`);

    // Route to appropriate handler
    switch (action) {
      case 'send': {
        // Never trust inviter identity from the request body: bind it to the verified JWT.
        if (invitationType === 'admin') {
          let caller;
          try { caller = await requireSuperAdmin(req); } catch (e) {
            if (e instanceof Response) return withCors(e, corsHeaders);
            throw e;
          }
          if (!caller.isServiceRole) body.invitedBy = caller.userId;
          return await sendAdminInvite(supabase, body);
        }
        const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
        const { data: authUser } = token ? await supabase.auth.getUser(token) : { data: { user: null } };
        if (!authUser?.user) {
          return new Response(JSON.stringify({ success: false, error: 'Authentication required' }), {
            status: 401, headers: { 'Content-Type': 'application/json', ...corsHeaders }
          });
        }
        body.userId = authUser.user.id;
        return await sendUserInvite(supabase, body);
      }
      
      case 'verify':
        // Token may arrive in the query string or the POST body.
        if (body?.token && !url.searchParams.get('token')) url.searchParams.set('token', String(body.token));
        return await verifyInvite(supabase, url, invitationType);
      
      case 'accept':
        return await acceptInvite(supabase, body, invitationType);
      
      case 'validate': {
        // Validation reveals account/role existence: super_admin only.
        try { await requireSuperAdmin(req); } catch (e) {
          if (e instanceof Response) return withCors(e, corsHeaders);
          throw e;
        }
        return await handleValidate(supabase, body);
      }

      // Tenant admins may cancel invitations for their own tenant. Resolve caller
      // identity from the JWT; handleTenantInvitationCancel performs tenant-scoped
      // authorization using the invitation's server-side tenant_id.
      case 'tenant_cancel': {
        const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\\s+/i, '').trim();
        const { data: authData, error: authError } = token
          ? await supabase.auth.getUser(token)
          : { data: { user: null }, error: null };
        if (authError || !authData?.user) {
          return json({ success: false, error: 'Authentication required' }, 401);
        }
        return await handleTenantInvitationCancel(
          supabase,
          body,
          { userId: authData.user.id, email: authData.user.email ?? '' },
          req
        );
      }

      // ---- Super-admin directory & lifecycle (server-authorized) ----
      case 'admin_list':
      case 'admin_cancel':
      case 'admin_resend':
      case 'admin_set_role':
      case 'admin_set_active': {
        let caller;
        try { caller = await requireSuperAdmin(req); } catch (e) {
          if (e instanceof Response) return withCors(e, corsHeaders);
          throw e;
        }
        return await handleAdminDirectory(supabase, action, body, caller, req);
      }
      
      default:
        return new Response(JSON.stringify({ 
          error: 'Invalid action. Use: send, verify, accept, or validate' 
        }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
    }

  } catch (error: any) {
    console.error('[user-invitations] Error:', error);
    return new Response(JSON.stringify({
      error: error.message || 'Internal server error'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
};

const ADMIN_ROLES = ['admin', 'platform_admin', 'super_admin'];

// Tenant invitations (SEC-13). Roles a tenant invitation may carry: the four tenant roles
// of the user_role type (user_tenants.role), the same four the Tenant Portal manages.
const TENANT_INVITE_ROLES = ['tenant_owner', 'tenant_admin', 'tenant_manager', 'tenant_viewer'];
// Tenant members who may invite for their own tenant.
const TENANT_INVITER_ROLES = ['tenant_owner', 'tenant_admin'];

// A platform role is valid when the role catalogue (platform_roles) lists it as
// assignable. If the catalogue cannot be read (for example before its migration
// is applied) the three built-in roles above are used, exactly as before.
async function isAssignableAdminRole(supabase: any, role: unknown): Promise<boolean> {
  if (typeof role !== 'string' || !role) return false;
  const { data, error } = await supabase
    .from('platform_roles')
    .select('role_key, is_assignable')
    .eq('role_key', role)
    .maybeSingle();
  if (error) return ADMIN_ROLES.includes(role);
  return !!data && data.is_assignable === true;
}
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...corsHeaders } });

function adminSiteUrl(): string {
  return (Deno.env.get('ADMIN_SITE_URL') || Deno.env.get('SITE_URL') || 'https://admin.kisanshaktiai.in').replace(/\/+$/, '');
}

async function handleAdminDirectory(supabase: any, action: string, body: any, caller: any, req: Request): Promise<Response> {
  const ip = req.headers.get('x-forwarded-for');
  const ua = req.headers.get('user-agent');
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (action === 'admin_list') {
    const [{ data: admins, error: aErr }, { data: invites, error: iErr }] = await Promise.all([
      supabase.from('admin_users').select('id, email, full_name, role, is_active, created_at, updated_at').order('created_at', { ascending: false }),
      supabase.from('admin_invites').select('id, email, role, status, expires_at, accepted_at, created_at, invited_by').order('created_at', { ascending: false }).limit(200),
    ]);
    if (aErr || iErr) return json({ error: (aErr || iErr).message }, 500);

    // Enrich with auth status (email verified, last sign-in) per admin id.
    const enriched = await Promise.all((admins || []).map(async (a: any) => {
      const { data } = await supabase.auth.admin.getUserById(a.id);
      const u = data?.user;
      return {
        ...a,
        email_confirmed_at: u?.email_confirmed_at ?? null,
        last_sign_in_at: u?.last_sign_in_at ?? null,
        auth_missing: !u,
        banned_until: (u as any)?.banned_until ?? null,
      };
    }));
    const now = Date.now();
    const inv = (invites || []).map((i: any) => ({
      ...i,
      status: i.status === 'pending' && new Date(i.expires_at).getTime() < now ? 'expired' : i.status,
    }));
    return json({ admins: enriched, invites: inv, caller_id: caller.userId });
  }

  if (action === 'admin_cancel') {
    if (!uuidRe.test(body?.inviteId || '')) return json({ error: 'Invalid invite id' }, 400);
    const { data, error } = await supabase.from('admin_invites')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', body.inviteId).eq('status', 'pending').select('id, email').maybeSingle();
    if (error) return json({ error: error.message }, 500);
    if (!data) return json({ error: 'Invite is not pending' }, 409);
    await auditAdminAction({ caller, action: 'admin_invite_cancelled', details: { invite_id: data.id, email: data.email }, ip, userAgent: ua });
    return json({ success: true });
  }

  if (action === 'admin_resend') {
    if (!uuidRe.test(body?.inviteId || '')) return json({ error: 'Invalid invite id' }, 400);
    const { data: old } = await supabase.from('admin_invites').select('id, email, role, status').eq('id', body.inviteId).maybeSingle();
    if (!old) return json({ error: 'Invite not found' }, 404);
    if (old.status === 'accepted') return json({ error: 'Invite already accepted' }, 409);
    await supabase.from('admin_invites').update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('email', old.email).eq('status', 'pending');
    const res = await sendAdminInvite(supabase, { email: old.email, role: old.role, invitedBy: caller.isServiceRole ? null : caller.userId });
    if (res.ok) await auditAdminAction({ caller, action: 'admin_invite_resent', details: { email: old.email, role: old.role }, ip, userAgent: ua });
    return res;
  }

  const targetId = body?.adminId;
  if (!uuidRe.test(targetId || '')) return json({ error: 'Invalid admin id' }, 400);
  if (!caller.isServiceRole && targetId === caller.userId) {
    return json({ error: 'You cannot change your own role or access' }, 403);
  }

  if (action === 'admin_set_role') {
    const role = body?.role;
    if (!(await isAssignableAdminRole(supabase, role))) return json({ error: 'Invalid role' }, 400);
    const lock = await guardLastSuperAdmin(supabase, targetId, { newRole: role });
    if (lock) return withCors(lock, corsHeaders);
    const { data, error } = await supabase.from('admin_users')
      .update({ role, updated_at: new Date().toISOString() }).eq('id', targetId).select('id, email, role').maybeSingle();
    if (error) return json({ error: error.message }, 500);
    if (!data) return json({ error: 'Admin not found' }, 404);
    await auditAdminAction({ caller, action: 'admin_role_changed', targetAdminId: targetId, details: { new_role: role }, ip, userAgent: ua });
    return json({ success: true, admin: data });
  }

  // admin_set_active
  const active = body?.active === true;
  const lock = await guardLastSuperAdmin(supabase, targetId, { deactivating: !active });
  if (lock) return withCors(lock, corsHeaders);
  const { data, error } = await supabase.from('admin_users')
    .update({ is_active: active, updated_at: new Date().toISOString() }).eq('id', targetId).select('id, email, is_active').maybeSingle();
  if (error) return json({ error: error.message }, 500);
  if (!data) return json({ error: 'Admin not found' }, 404);
  // Deactivation also revokes live sessions so access ends immediately.
  if (!active) {
    try { await supabase.auth.admin.signOut(targetId, 'global'); } catch (_) { /* best effort */ }
  }
  await auditAdminAction({ caller, action: active ? 'admin_reactivated' : 'admin_deactivated', targetAdminId: targetId, details: {}, ip, userAgent: ua });
  return json({ success: true, admin: data });
}

/**
 * Cancel a tenant invitation and revoke the membership provisioned for that exact
 * invitation. Caller identity always comes from the verified JWT, never the body.
 */
async function handleTenantInvitationCancel(
  supabase: any,
  body: any,
  caller: { userId: string; email: string },
  req: Request
): Promise<Response> {
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const inviteId = body?.inviteId;
  if (!uuidRe.test(inviteId || '')) return json({ success: false, error: 'Invalid invite id' }, 400);

  const { data: invite, error: inviteError } = await supabase
    .from('user_invitations')
    .select('id, email, tenant_id, user_id, status')
    .eq('id', inviteId)
    .maybeSingle();

  if (inviteError) return json({ success: false, error: inviteError.message }, 500);
  if (!invite) return json({ success: false, error: 'Invitation not found' }, 404);
  if (!['pending', 'sent', 'clicked', 'cancelled'].includes(invite.status)) {
    return json({ success: false, error: 'Invitation is no longer cancellable' }, 409);
  }

  // Match the same access policy used by sendUserInvite: platform admins, or an
  // active owner/admin membership in the invitation's tenant.
  const [{ data: adminUser, error: adminError }, { data: tenantMembership, error: tenantError }] =
    await Promise.all([
      supabase.from('admin_users').select('id, role, is_active')
        .eq('id', caller.userId).eq('is_active', true).maybeSingle(),
      supabase.from('user_tenants').select('id, role, is_active')
        .eq('user_id', caller.userId).eq('tenant_id', invite.tenant_id)
        .eq('is_active', true).maybeSingle()
    ]);

  if (adminError || tenantError) {
    return json({ success: false, error: (adminError || tenantError).message }, 500);
  }

  const isPlatformAdmin = !!adminUser &&
    ['super_admin', 'platform_admin'].includes(adminUser.role);
  const isTenantInviter = !!tenantMembership &&
    TENANT_INVITER_ROLES.includes(tenantMembership.role);

  if (!isPlatformAdmin && !isTenantInviter) {
    return json({ success: false, error: 'Not authorized to cancel invitations for this tenant' }, 403);
  }

  const now = new Date().toISOString();

  // Make the token unusable first. Retrying a cancelled row is intentionally
  // supported so a transient membership-revocation failure can be repaired.
  if (invite.status !== 'cancelled') {
    const { data: cancelled, error: cancelError } = await supabase
      .from('user_invitations')
      .update({ status: 'cancelled', updated_at: now })
      .eq('id', invite.id)
      .in('status', ['pending', 'sent', 'clicked'])
      .select('id')
      .maybeSingle();

    if (cancelError) return json({ success: false, error: cancelError.message }, 500);
    if (!cancelled) return json({ success: false, error: 'Invitation changed before it could be cancelled' }, 409);
  }

  if (invite.user_id) {
    // The send flow tags its membership with this invitation ID. Never deactivate
    // a separate pre-existing membership for the same user and tenant.
    const { data: linkedMembership, error: lookupMembershipError } = await supabase
      .from('user_tenants')
      .select('id, is_active')
      .eq('user_id', invite.user_id)
      .eq('tenant_id', invite.tenant_id)
      .eq('metadata->>invitation_id', invite.id)
      .maybeSingle();

    if (lookupMembershipError) {
      return json({ success: false, error: 'Could not verify invitation membership: ' + lookupMembershipError.message }, 500);
    }

    if (linkedMembership?.is_active) {
      const { data: revoked, error: revokeError } = await supabase
        .from('user_tenants')
        .update({ is_active: false, updated_at: now })
        .eq('id', linkedMembership.id)
        .eq('is_active', true)
        .select('id')
        .maybeSingle();

      if (revokeError || !revoked) {
        return json({
          success: false,
          error: revokeError?.message || 'Could not revoke the membership created for this invitation',
          invitationCancelled: true
        }, 500);
      }
    }

    const [{ count: activeMemberships, error: membershipCountError }, { data: activeAdmin, error: activeAdminError }] =
      await Promise.all([
        supabase.from('user_tenants').select('id', { count: 'exact', head: true })
          .eq('user_id', invite.user_id).eq('is_active', true),
        supabase.from('admin_users').select('id')
          .eq('id', invite.user_id).eq('is_active', true).maybeSingle()
      ]);

    if (membershipCountError || activeAdminError) {
      return json({
        success: false,
        error: 'Membership revoked, but the remaining account access could not be verified',
        invitationCancelled: true
      }, 500);
    }

    // This invitation creates a fresh auth account. Disable it only when this
    // invitation was its sole authorization path; preserve accounts with other roles.
    if ((activeMemberships || 0) === 0 && !activeAdmin) {
      const { error: banError } = await supabase.auth.admin.updateUserById(invite.user_id, {
        ban_duration: '876000h'
      });
      if (banError) {
        return json({
          success: false,
          error: 'Membership revoked, but the unassigned invited account could not be disabled: ' + banError.message,
          invitationCancelled: true
        }, 500);
      }

      const { error: signOutError } = await supabase.auth.admin.signOut(invite.user_id, 'global');
      if (signOutError) {
        return json({
          success: false,
          error: 'Membership revoked and account disabled, but session revocation failed: ' + signOutError.message,
          invitationCancelled: true
        }, 500);
      }
    }
  }

  await auditAdminAction({
    caller,
    action: 'tenant_invitation_cancelled',
    details: { invitation_id: invite.id, tenant_id: invite.tenant_id, email: invite.email },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent')
  });

  return json({ success: true });
}

// Handle direct validation requests (replacement for validate-user-invitation function)
async function handleValidate(supabase: any, body: any): Promise<Response> {
  const { email, tenantId, invitationType, role } = body;
  
  if (!email || !invitationType || !role) {
    return new Response(JSON.stringify({
      isValid: false,
      exists: false,
      issues: ['Missing required fields: email, invitationType, and role are required'],
      existingRoles: { isAdmin: false, isTenantUser: false, tenantIds: [] },
      pendingInvites: { hasAdminInvite: false, hasUserInvite: false, tenantIds: [] },
      normalizedEmail: email || ''
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
  
  const result = await validateInvitation(supabase, { email, tenantId, invitationType, role });
  
  return new Response(JSON.stringify(result), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders }
  });
}

// Send admin invitation
async function sendAdminInvite(supabase: any, body: any): Promise<Response> {
  const {
    email,
    role,
    invitedBy,
    organizationName = 'KisanShaktiAI',
    appLogo,
    primaryColor = '#2563eb'
  } = body;

  if (!email || !role || !invitedBy) {
    return new Response(JSON.stringify({ 
      error: 'Missing required fields: email, role, invitedBy' 
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  if (!(await isAssignableAdminRole(supabase, role))) {
    return new Response(JSON.stringify({ 
      error: 'Invalid role. It must be an assignable platform role' 
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  // Comprehensive validation using inlined function (no external call)
  console.log('[sendAdminInvite] Validating invitation for:', email);
  const validation = await validateInvitation(supabase, {
    email,
    invitationType: 'admin',
    role
  });

  if (!validation.isValid) {
    console.log('[sendAdminInvite] Validation failed:', validation.issues);
    return new Response(JSON.stringify({ 
      error: validation.issues.join('; '),
      validationDetails: validation
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  const normalizedEmail = validation.normalizedEmail;
  const inviteToken = generateInviteToken();

  const { data: invite, error: inviteError } = await supabase
    .from('admin_invites')
    .insert({
      email: normalizedEmail,
      role,
      invite_token: inviteToken,
      invited_by: invitedBy,
      status: 'pending',
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      metadata: { organizationName, appLogo, primaryColor }
    })
    .select()
    .single();

  if (inviteError) {
    throw new Error(`Failed to create invite: ${inviteError.message}`);
  }

  const siteUrl = adminSiteUrl();
  // The admin portal serves the invitation page at /admin-invite/:token (src/App.tsx).
  const inviteUrl = `${siteUrl}/admin-invite/${inviteToken}`;

  // Call send-auth-email function instead of using Resend directly
  const { data: emailResult, error: emailError } = await supabase.functions.invoke('send-auth-email', {
    body: {
      type: 'admin_invite',
      email: normalizedEmail,
      redirectTo: inviteUrl,
      metadata: {
        app_name: organizationName,
        company_name: organizationName,
        primary_color: primaryColor,
        role: role,
        organization_name: organizationName,
        invite_url: inviteUrl,
        user_name: normalizedEmail.split('@')[0]
      }
    }
  });

  if (emailError) {
    console.error('Failed to send email:', emailError);
    await supabase.from('admin_invites').delete().eq('id', invite.id);
    throw new Error(`Failed to send email: ${emailError.message}`);
  }

  console.log('Admin invite email sent:', emailResult);

  return new Response(JSON.stringify({
    success: true,
    inviteId: invite.id,
    message: 'Admin invitation sent successfully',
    emailId: emailResult?.messageId
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

// Tenant invitation e-mail: a Supabase recovery link to the central auth service's reset
// page (as for the tenant owner in create-tenant-with-admin), sent through send-auth-email
// with the existing user_invite template. Returns whether the e-mail went out.
async function sendTenantInviteEmail(supabase: any, p: {
  email: string; tenantId: string; role: string; firstName: string; tenantName: string; inviterName?: string;
}): Promise<boolean> {
  try {
    const setPasswordRedirect =
      Deno.env.get('TENANT_RESET_PASSWORD_URL') || 'https://auth.kisanshaktiai.in/reset-password?target=partner';

    const { data: linkData, error: linkError } = await supabase.auth.admin.generateLink({
      type: 'recovery',
      email: p.email,
      options: { redirectTo: setPasswordRedirect }
    });

    const actionLink = linkData?.properties?.action_link;
    if (linkError || !actionLink) {
      throw new Error(linkError?.message || 'Could not generate set-password link');
    }

    // Fetch tenant branding for white-label support
    const { data: whiteLabelConfig } = await supabase
      .from('white_label_configs')
      .select('brand_identity')
      .eq('tenant_id', p.tenantId)
      .single();

    const brandIdentity = whiteLabelConfig?.brand_identity || {};

    const { data: emailResult, error: emailError } = await supabase.functions.invoke('send-auth-email', {
      body: {
        type: 'user_invite',
        email: p.email,
        tenantId: p.tenantId,
        redirectTo: actionLink,
        metadata: {
          app_name: brandIdentity.app_name || 'KisanShaktiAI',
          company_name: brandIdentity.company_name || 'KisanShaktiAI',
          primary_color: brandIdentity.primary_color || '#6366f1',
          role: p.role,
          tenant_name: p.tenantName,
          inviter_name: p.inviterName || 'Team Admin',
          invite_url: actionLink,
          user_name: p.firstName
        }
      }
    });

    if (emailError || emailResult?.success === false) {
      throw new Error(emailError?.message || emailResult?.error || 'send-auth-email failed');
    }
    return true;
  } catch (emailError) {
    console.error('Failed to send user invite email:', emailError);
    return false;
  }
}

// Send user invitation
async function sendUserInvite(supabase: any, body: any): Promise<Response> {
  const { tenantId, email, firstName, lastName, role, tenantName, inviterName, userId } = body;

  if (!tenantId || !email || !firstName || !role || !userId) {
    return new Response(JSON.stringify({ success: false, error: 'Missing required fields' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(userId) || !uuidRegex.test(tenantId)) {
    return new Response(JSON.stringify({ success: false, error: 'Invalid ID format' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }

  // SEC-13: the role must be a tenant role. Platform roles are never granted here.
  if (!TENANT_INVITE_ROLES.includes(role)) {
    return new Response(JSON.stringify({ success: false, error: 'Invalid role for a tenant invitation' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }

  const { data: tenantData, error: tenantError } = await supabase
    .from('tenants')
    .select('id, name')
    .eq('id', tenantId)
    .single();

  if (tenantError || !tenantData) {
    return new Response(JSON.stringify({ success: false, error: 'Tenant does not exist' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }

  // Check authorization: either super_admin/platform_admin OR the tenant's owner/admin.
  // SEC-13: this runs BEFORE any lookup of the invited e-mail, so a caller who may not
  // invite for this tenant learns nothing about the address.
  let isAuthorized = false;
  let isPlatformAdmin = false;
  let inviterTenantRole: string | null = null;
  
  // First check if user is a super_admin or platform_admin
  const { data: adminUser, error: adminError } = await supabase
    .from('admin_users')
    .select('id, role')
    .eq('id', userId)
    .eq('is_active', true)
    .single();
  
  if (adminUser && ['super_admin', 'platform_admin'].includes(adminUser.role)) {
    console.log('[sendUserInvite] User is authorized as admin:', adminUser.role);
    isAuthorized = true;
    isPlatformAdmin = true;
  }
  
  // If not admin, check user_tenants: only the tenant's owner or admin may invite.
  if (!isAuthorized) {
    const { data: userTenant, error: userTenantError } = await supabase
      .from('user_tenants')
      .select('id, role')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .eq('is_active', true)
      .single();
    
    if (userTenant && TENANT_INVITER_ROLES.includes(userTenant.role)) {
      console.log('[sendUserInvite] User is authorized via user_tenants:', userTenant.role);
      isAuthorized = true;
      inviterTenantRole = userTenant.role;
    }
  }

  if (!isAuthorized) {
    console.log('[sendUserInvite] User not authorized. userId:', userId, 'tenantId:', tenantId);
    return new Response(JSON.stringify({ success: false, error: 'User not authorized to invite for this tenant' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }

  // Only a platform admin or the tenant owner may invite another owner.
  if (role === 'tenant_owner' && !isPlatformAdmin && inviterTenantRole !== 'tenant_owner') {
    return new Response(JSON.stringify({ success: false, error: 'Only the tenant owner can invite an owner' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }

  // Resend: a fresh set-password e-mail for an invitation already sent for this tenant.
  // No new login or membership is created.
  if (body.resend === true) {
    const normalized = String(email).toLowerCase().trim();
    const { data: existing } = await supabase
      .from('user_invitations')
      .select('id, user_id, role, first_name, status, metadata')
      .eq('tenant_id', tenantId)
      .eq('email', normalized)
      .in('status', ['sent', 'pending'])
      .not('user_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!existing) {
      return new Response(JSON.stringify({ success: false, error: 'No sent invitation found for this e-mail in this tenant' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }
    const resent = await sendTenantInviteEmail(supabase, {
      email: normalized, tenantId, role: existing.role, firstName: existing.first_name || firstName,
      tenantName: tenantName || tenantData.name, inviterName,
    });
    await supabase
      .from('user_invitations')
      .update({
        sent_at: resent ? new Date().toISOString() : undefined,
        updated_at: new Date().toISOString(),
        metadata: { ...(existing.metadata || {}), email_sent: resent, resent_at: new Date().toISOString() }
      })
      .eq('id', existing.id);
    return new Response(JSON.stringify(resent
      ? { success: true, invitation_id: existing.id, emailSent: true, message: 'Invitation resent successfully' }
      : { success: false, error: 'The e-mail could not be sent' }), {
      status: resent ? 200 : 502,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }

  // Comprehensive validation using inlined function (no external call)
  console.log('[sendUserInvite] Validating invitation for:', email, 'tenant:', tenantId);
  const validation = await validateInvitation(supabase, {
    email,
    tenantId,
    invitationType: 'user',
    role
  });

  if (!validation.isValid) {
    console.log('[sendUserInvite] Validation failed:', validation.issues);
    return new Response(JSON.stringify({ 
      success: false, 
      error: validation.issues.join('; ')
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }

  const normalizedEmail = validation.normalizedEmail;

  // The invitation is recorded first (traceability), then the person gets a login and
  // their tenant membership with the chosen role, then a set-password link by e-mail.
  // This is the same pattern create-tenant-with-admin uses for the tenant owner; before,
  // an accepted tenant invitation created a login with no tenant membership at all.
  const invitationToken = crypto.randomUUID();

  const invitationData = {
    tenant_id: tenantId,
    email: normalizedEmail,
    first_name: firstName,
    last_name: lastName || '',
    role: role,
    invitation_token: invitationToken,
    invitation_type: 'admin_invite',
    status: 'pending',
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    created_by: userId,
    invited_by: userId,
    inviter_name: inviterName || 'Team Admin',
    tenant_name: tenantName || tenantData.name,
    metadata: {
      invitation_source: 'onboarding',
      auth_flow: 'set_password_link'
    }
  };

  const { data: invitation, error: insertError } = await supabase
    .from('user_invitations')
    .insert(invitationData)
    .select('id')
    .single();

  if (insertError) {
    return new Response(JSON.stringify({ success: false, error: insertError.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }

  // A failed invitation is closed, never deleted, so the attempt stays traceable.
  const closeInvitation = (reason: string) => supabase
    .from('user_invitations')
    .update({
      status: 'cancelled',
      updated_at: new Date().toISOString(),
      metadata: { ...invitationData.metadata, failure: reason }
    })
    .eq('id', invitation.id);

  // 1. Login. The password is never shown, logged or sent: the person sets their own
  //    through the e-mailed link. It only has to be unguessable.
  const randomPassword =
    Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('') + '!A1a';
  const fullName = `${firstName} ${lastName || ''}`.trim();
  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email: normalizedEmail,
    password: randomPassword,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      tenant_id: tenantId,
      invite_role: role,
      created_via: 'tenant_invitation'
    }
  });

  if (createError || !created?.user) {
    const message = createError?.message || 'Failed to create the login';
    await closeInvitation(message);
    const exists = /already|registered|exists/i.test(message);
    return new Response(JSON.stringify({
      success: false,
      error: exists ? 'An account with this email already exists.' : message
    }), {
      status: exists ? 409 : 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }

  // 2. Tenant membership with the invited role.
  const { error: membershipError } = await supabase
    .from('user_tenants')
    .insert({
      user_id: created.user.id,
      tenant_id: tenantId,
      role,
      is_active: true,
      is_primary: false,
      invited_by: userId,
      invited_at: new Date().toISOString(),
      metadata: { invitation_id: invitation.id, created_via: 'tenant_invitation' }
    });

  if (membershipError) {
    await closeInvitation(membershipError.message);
    // Remove only the login created seconds ago, so the e-mail can be invited again.
    await supabase.auth.admin.deleteUser(created.user.id);
    return new Response(JSON.stringify({ success: false, error: `Failed to add the tenant membership: ${membershipError.message}` }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }

  // Mark the invitation sent and link the provisioned account before issuing the
  // recovery URL. The status predicate prevents a concurrent cancellation from
  // being overwritten by this send operation.
  const sentAt = new Date().toISOString();
  const { data: markedSent, error: markSentError } = await supabase
    .from('user_invitations')
    .update({
      user_id: created.user.id,
      status: 'sent',
      sent_at: sentAt,
      updated_at: sentAt,
      metadata: { ...invitationData.metadata, email_sent: false }
    })
    .eq('id', invitation.id)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();

  if (markSentError || !markedSent) {
    // Cancellation won the race. Remove the provisional membership and disable
    // the random-password account before returning; no recovery email is sent.
    const { error: cleanupMembershipError } = await supabase
      .from('user_tenants')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('user_id', created.user.id)
      .eq('tenant_id', tenantId)
      .eq('metadata->>invitation_id', invitation.id);
    if (cleanupMembershipError) {
      console.error('[sendUserInvite] Failed to clean up cancelled invitation membership:', cleanupMembershipError);
    }

    const { error: banError } = await supabase.auth.admin.updateUserById(created.user.id, {
      ban_duration: '876000h'
    });
    if (banError) console.error('[sendUserInvite] Failed to disable cancelled invitation account:', banError);
    const { error: signOutError } = await supabase.auth.admin.signOut(created.user.id, 'global');
    if (signOutError) console.error('[sendUserInvite] Failed to revoke cancelled invitation sessions:', signOutError);

    await closeInvitation(markSentError?.message || 'Invitation cancelled while it was being provisioned');
    return json({
      success: false,
      error: 'Invitation was cancelled before it could be activated'
    }, 409);
  }

  // 3. Set-password link, sent with the existing user_invite template.
  const emailSent = await sendTenantInviteEmail(supabase, {
    email: normalizedEmail, tenantId, role, firstName,
    tenantName: tenantName || tenantData.name, inviterName,
  });

  // Do not touch the status here: a tenant admin may have cancelled the
  // invitation while the mail provider was processing the request.
  const { error: emailStatusError } = await supabase
    .from('user_invitations')
    .update({
      updated_at: new Date().toISOString(),
      metadata: { ...invitationData.metadata, email_sent: emailSent }
    })
    .eq('id', invitation.id)
    .eq('status', 'sent');
  if (emailStatusError) {
    console.error('[sendUserInvite] Could not record invitation email status:', emailStatusError);
  }

  return new Response(JSON.stringify({
    success: true,
    invitation_id: invitation.id,
    emailSent,
    message: emailSent
      ? 'Invitation sent successfully'
      : 'The user and tenant membership were created, but the e-mail could not be sent. Use Resend.'
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders }
  });
}

// Verify invite
async function verifyInvite(supabase: any, url: URL, invitationType: string): Promise<Response> {
  const token = url.searchParams.get('token');
  if (!token) {
    return new Response(JSON.stringify({ error: 'Missing invite token' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  const table = invitationType === 'admin' ? 'admin_invites' : 'user_invitations';
  const tokenField = invitationType === 'admin' ? 'invite_token' : 'invitation_token';

  const { data: invite, error } = await supabase
    .from(table)
    .select('*')
    .eq(tokenField, token)
    .single();

  if (error || !invite) {
    return new Response(JSON.stringify({
      valid: false,
      error: 'Invalid invite token'
    }), {
      status: 404,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  // Cancelled invitations must stay invalid even if a password setup link
  // was already sent and its token has not expired.
  const isValid = invite.status === 'pending' || invite.status === 'sent';
  const notExpired = new Date(invite.expires_at) > new Date();

  if (!isValid || !notExpired) {
    return new Response(JSON.stringify({
      valid: false,
      error: !isValid ? 'Invite has already been used' : 'Invite has expired'
    }), {
      status: 410,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  return new Response(JSON.stringify({
    valid: true,
    email: invite.email,
    role: invite.role,
    expiresAt: invite.expires_at,
    metadata: invite.metadata || {}
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

// Accept invite
async function acceptInvite(supabase: any, body: any, invitationType: string): Promise<Response> {
  const { token, fullName, password, phone } = body;

  if (!token || !fullName || !password) {
    return new Response(JSON.stringify({ 
      error: 'Missing required fields: token, fullName, password' 
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  const table = invitationType === 'admin' ? 'admin_invites' : 'user_invitations';
  const tokenField = invitationType === 'admin' ? 'invite_token' : 'invitation_token';

  const { data: invite, error: validateError } = await supabase
    .from(table)
    .select('*')
    .eq(tokenField, token)
    .single();

  if (validateError || !invite) {
    return new Response(JSON.stringify({ error: 'Invalid invite token' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  // Never allow a cancelled invitation's previously issued recovery link to
  // restore access to the tenant.
  const isValid = (invite.status === 'pending' || invite.status === 'sent') && 
                  new Date(invite.expires_at) > new Date();

  if (!isValid) {
    return new Response(JSON.stringify({
      error: invite.status === 'accepted' ? 'Invite has already been used' : 'Invite has expired'
    }), {
      status: 410,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  if (String(password).length < 8 || String(fullName).trim().length < 2) {
    return json({ error: 'Password must be at least 8 characters and full name is required' }, 400);
  }
  if (invitationType === 'admin' && !(await isAssignableAdminRole(supabase, invite.role))) {
    return json({ error: 'Invite carries an invalid role' }, 400);
  }

  // Atomically claim the token (single use, race-safe) before creating anything.
  const { data: claimed } = await supabase
    .from(table)
    .update({ status: 'accepted', accepted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq(tokenField, token)
    .eq('status', invite.status)
    .select('id')
    .maybeSingle();
  if (!claimed) return json({ error: 'Invite has already been used' }, 410);

  const releaseClaim = () => supabase.from(table)
    .update({ status: invite.status, accepted_at: null, updated_at: new Date().toISOString() })
    .eq(tokenField, token);

  // Clicking the emailed link proves ownership of the address → account is
  // created email-verified and active immediately.
  const { data: userData, error: userError } = await supabase.auth.admin.createUser({
    email: invite.email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      phone: phone || '',
      invite_role: invite.role
    }
  });

  if (userError) {
    await releaseClaim();
    const exists = /already|registered|exists/i.test(userError.message);
    return json({ error: exists ? 'An account with this email already exists. Please sign in or reset your password.' : `Failed to create user: ${userError.message}` }, exists ? 409 : 500);
  }

  if (invitationType === 'admin') {
    const { error: adminError } = await supabase
      .from('admin_users')
      .insert({
        id: userData.user.id,
        email: invite.email,
        full_name: fullName,
        role: invite.role,
        is_active: true
      });

    if (adminError) {
      await supabase.auth.admin.deleteUser(userData.user.id);
      await releaseClaim();
      throw new Error(`Failed to create admin user: ${adminError.message}`);
    }
    await auditAdminAction({
      caller: { userId: userData.user.id, email: invite.email },
      action: 'admin_invite_accepted',
      targetAdminId: userData.user.id,
      details: { role: invite.role, invite_id: invite.id, invited_by: invite.invited_by },
    });
  }

  return new Response(JSON.stringify({
    success: true,
    message: `${invitationType === 'admin' ? 'Admin' : 'User'} account created successfully`,
    user: {
      id: userData.user.id,
      email: userData.user.email,
      role: invite.role
    }
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

serve(handler);
