import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { RateLimiter, RATE_LIMITS } from '../_shared/rateLimiter.ts';
import {
  requireSuperAdmin,
  withCors as addCors,
  auditAdminAction,
  guardLastSuperAdmin,
  type Caller,
} from '../_shared/requireSuperAdmin.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const rateLimiter = new RateLimiter();
  const clientIP = rateLimiter.getClientIP(req);

  try {
    console.log(`[user-management] ${req.method} ${req.url}`);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const url = new URL(req.url);
    let operation = url.searchParams.get('operation');

    let body: any = {};
    if (req.method === 'POST') {
      body = await req.json();
      operation = body.operation || operation;
    }

    if (!operation) {
      return new Response(JSON.stringify({ 
        error: 'Operation is required. Use: check-exists, get-by-email, register, update, deactivate, or list' 
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    console.log(`[user-management] operation: ${operation}`);

    // Apply rate limiting based on operation and environment
    const isProduction = Deno.env.get('ENVIRONMENT') === 'production';
    let rateLimitConfig = RATE_LIMITS.MEDIUM;
    
    if (operation === 'register') {
      // Stricter rate limits in production, more relaxed in development
      rateLimitConfig = isProduction 
        ? RATE_LIMITS.HIGH_SENSITIVITY  // 3 requests/min in production
        : RATE_LIMITS.MEDIUM;           // 10 requests/min in development
    }

    const rateLimitResult = await rateLimiter.checkLimit(
      clientIP,
      'user-management',
      rateLimitConfig
    );

    const rateLimitHeaders = rateLimiter.getRateLimitHeaders(rateLimitResult);

    if (!rateLimitResult.allowed) {
      console.warn(`[user-management] Rate limit exceeded for IP: ${clientIP}`);
      return new Response(JSON.stringify({ 
        error: 'Rate limit exceeded. Please try again later.',
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfter: rateLimitResult.retryAfter
      }), {
        status: 429,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json',
          ...rateLimitHeaders
        }
      });
    }

    // SECURITY: privileged operations must prove the caller is an active
    // super_admin (verify_jwt=false + service-role client bypasses RLS).
    // SEC-21: check-exists and get-by-email/get disclosed whether an e-mail is
    // registered (and whether it is an admin) to unauthenticated callers. Every
    // caller of those routes in the portal is a signed-in super admin, so they
    // are now behind the same guard.
    const PRIVILEGED = new Set(['update', 'deactivate', 'list', 'register', 'check-exists', 'get-by-email', 'get']);
    let caller: Caller | null = null;
    if (PRIVILEGED.has(operation)) {
      try {
        caller = await requireSuperAdmin(req);
      } catch (e) {
        if (e instanceof Response) return addCors(e, { ...corsHeaders, ...rateLimitHeaders });
        throw e;
      }
    }

    switch (operation) {
      case 'check-exists':
        return await checkUserExists(supabase, body, rateLimitHeaders);
      
      case 'get-by-email':
      case 'get':
        return await getUserByEmail(supabase, body, rateLimitHeaders, req);
      
      case 'register':
        return await registerUser(supabase, body, rateLimitHeaders, caller);
      
      case 'update':
        return await updateUser(supabase, body, rateLimitHeaders, caller, req);
      
      case 'deactivate':
        return await deactivateUser(supabase, body, rateLimitHeaders, caller, req);
      
      case 'list':
        return await listUsers(supabase, body, rateLimitHeaders);
      
      default:
        return new Response(JSON.stringify({ 
          error: `Invalid operation: ${operation}. Use: check-exists, get-by-email, register, update, deactivate, or list` 
        }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders },
        });
    }

  } catch (error: any) {
    console.error('[user-management] Error:', error);
    
    // Provide specific error messages based on error type
    let errorMessage = 'Failed to process request';
    let statusCode = 500;
    
    const errorStr = error.message?.toLowerCase() || '';
    
    if (errorStr.includes('not found') || errorStr.includes('does not exist')) {
      errorMessage = 'User not found';
      statusCode = 404;
    } else if (errorStr.includes('already exists') || errorStr.includes('duplicate')) {
      errorMessage = 'User already exists';
      statusCode = 409;
    } else if (errorStr.includes('invalid') || errorStr.includes('required') || errorStr.includes('missing')) {
      errorMessage = 'Invalid request data';
      statusCode = 400;
    } else if (errorStr.includes('unauthorized') || errorStr.includes('permission')) {
      errorMessage = 'Unauthorized access';
      statusCode = 403;
    }
    
    return new Response(JSON.stringify({
      error: errorMessage,
      details: error.message,
      correlationId: crypto.randomUUID()
    }), {
      status: statusCode,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
};

/**
 * Check if user exists in auth.users
 */
async function checkUserExists(supabase: any, body: any, rateLimitHeaders: any): Promise<Response> {
  const { email, user_email } = body;
  const emailToCheck = email || user_email;

  if (!emailToCheck) {
    return new Response(JSON.stringify({ 
      error: 'Email is required',
      code: 'MISSING_EMAIL'
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  console.log(`[user-management] Checking if user exists: ${emailToCheck}`);

  // Get all users from auth
  const { data: users, error: authError } = await supabase.auth.admin.listUsers();

  if (authError) {
    console.error('[user-management] Error fetching auth users:', authError);
    return new Response(JSON.stringify({ 
      error: 'Failed to check user existence',
      code: 'AUTH_ERROR',
      details: authError.message
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  const user = users.users.find((u: any) => u.email === emailToCheck);

  if (!user) {
    return new Response(JSON.stringify({ 
      exists: false
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  // Check if user is an admin
  const { data: adminData, error: adminError } = await supabase
    .from('admin_users')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  const isAdmin = !!(!adminError && adminData);

  // Unauthenticated (pre-auth) endpoint: return existence only, no PII/roles.
  return new Response(JSON.stringify({ 
    exists: true,
    isAdmin
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
  });
}

/**
 * Get user by email
 */
async function getUserByEmail(supabase: any, body: any, rateLimitHeaders: any, req: Request): Promise<Response> {
  // Full records are only for super_admins; unauthenticated callers (invite /
  // bootstrap existence checks) get a boolean.
  let isSuperAdmin = false;
  try { await requireSuperAdmin(req); isSuperAdmin = true; } catch { isSuperAdmin = false; }
  const { email, user_email } = body;
  const emailToGet = email || user_email;

  if (!emailToGet) {
    return new Response(JSON.stringify({ 
      error: 'Email is required',
      code: 'MISSING_EMAIL'
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  console.log(`[user-management] Getting user by email: ${emailToGet}`);

  // Get user from auth.users
  const { data: users, error: authError } = await supabase.auth.admin.listUsers();

  if (authError) {
    console.error('[user-management] Error fetching users:', authError);
    return new Response(JSON.stringify({ 
      error: 'Failed to fetch user',
      code: 'AUTH_ERROR'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  const user = users.users.find((u: any) => u.email === emailToGet);

  if (!user) {
    return new Response(JSON.stringify(isSuperAdmin ? [] : { exists: false }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  if (!isSuperAdmin) {
    return new Response(JSON.stringify({ exists: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  return new Response(JSON.stringify([{
    id: user.id,
    email: user.email,
    created_at: user.created_at,
    email_confirmed_at: user.email_confirmed_at,
    user_metadata: user.user_metadata
  }]), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
  });
}

/**
 * Register a new user with optional welcome email
 */
async function registerUser(supabase: any, body: any, rateLimitHeaders: any, caller: Caller | null): Promise<Response> {
  const { 
    email, 
    password, 
    full_name, 
    tenant_id, 
    send_welcome_email = false,
    metadata = {} 
  } = body;

  if (!email) {
    return new Response(JSON.stringify({ 
      error: 'Email is required',
      code: 'MISSING_EMAIL'
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  console.log(`[user-management] Registering user: ${email}`);

  // Check if user already exists
  const { data: existingUsers } = await supabase.auth.admin.listUsers();
  const existingUser = existingUsers?.users.find((u: any) => u.email === email);

  if (existingUser) {
    console.log(`[user-management] User exists, updating metadata: ${email}`);
    
    // Update user metadata
    const updateMetadata: any = { ...existingUser.user_metadata };
    if (full_name) updateMetadata.full_name = full_name;
    if (tenant_id) updateMetadata.tenant_id = tenant_id;
    Object.assign(updateMetadata, metadata);

    const { error: updateError } = await supabase.auth.admin.updateUserById(
      existingUser.id,
      { user_metadata: updateMetadata }
    );

    if (updateError) {
      console.error('[user-management] Error updating user metadata:', updateError);
      return new Response(JSON.stringify({ 
        error: 'Failed to update user',
        code: 'UPDATE_ERROR'
      }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
      });
    }

    return new Response(JSON.stringify({ 
      status: 'updated',
      userId: existingUser.id,
      email: existingUser.email,
      isNewUser: false,
      message: 'User already exists, metadata updated'
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  // Generate secure password if not provided
  const userPassword = password || generateSecurePassword();

  // Create new user
  const userMetadata: any = {};
  if (full_name) userMetadata.full_name = full_name;
  if (tenant_id) userMetadata.tenant_id = tenant_id;
  Object.assign(userMetadata, metadata);

  const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
    email,
    password: userPassword,
    email_confirm: false,
    user_metadata: userMetadata
  });

  if (createError) {
    console.error('[user-management] Error creating user:', createError);
    return new Response(JSON.stringify({ 
      error: 'Failed to create user',
      code: 'CREATE_ERROR',
      details: createError.message
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  console.log(`[user-management] User created successfully: ${email}`);

  // Send welcome email if requested
  let emailSent = false;
  if (send_welcome_email) {
    try {
      const { error: emailError } = await supabase.functions.invoke('send-email', {
        body: {
          to: email,
          subject: 'Welcome to the Platform',
          html: `
            <h1>Welcome!</h1>
            <p>Your account has been created.</p>
            <p><strong>Email:</strong> ${email}</p>
            <p><strong>Temporary Password:</strong> ${userPassword}</p>
            <p>Please log in and change your password.</p>
          `
        }
      });

      if (emailError) {
        console.error('[user-management] Error sending welcome email:', emailError);
      } else {
        emailSent = true;
      }
    } catch (emailError) {
      console.error('[user-management] Failed to send welcome email:', emailError);
    }
  }

  return new Response(JSON.stringify({ 
    status: 'created',
    userId: newUser.user.id,
    email: newUser.user.email,
    isNewUser: true,
    emailSent,
    tempPassword: !password ? userPassword : undefined,
    message: 'User created successfully'
  }), {
    status: 201,
    headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
  });
}

/**
 * Update user metadata
 */
async function updateUser(supabase: any, body: any, rateLimitHeaders: any, caller: Caller | null, req: Request): Promise<Response> {
  const { user_id, email, metadata } = body;

  if (!user_id && !email) {
    return new Response(JSON.stringify({ 
      error: 'User ID or email is required',
      code: 'MISSING_IDENTIFIER'
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  console.log(`[user-management] Updating user: ${user_id || email}`);

  let userId = user_id;

  // If only email provided, get user ID
  if (!userId && email) {
    const { data: users } = await supabase.auth.admin.listUsers();
    const user = users?.users.find((u: any) => u.email === email);
    if (!user) {
      return new Response(JSON.stringify({ 
        error: 'User not found',
        code: 'USER_NOT_FOUND'
      }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
      });
    }
    userId = user.id;
  }

  // Never let an update strip the last active super_admin.
  const updLockout = await guardLastSuperAdmin(supabase, userId, {
    newRole: metadata?.role ?? null,
  });
  if (updLockout) return addCors(updLockout, { ...corsHeaders, ...rateLimitHeaders });

  // Update user metadata
  const { error: updateError } = await supabase.auth.admin.updateUserById(
    userId,
    { user_metadata: metadata }
  );

  if (updateError) {
    console.error('[user-management] Error updating user:', updateError);
    return new Response(JSON.stringify({ 
      error: 'Failed to update user',
      code: 'UPDATE_ERROR',
      details: updateError.message
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  await auditAdminAction({
    caller,
    action: 'user_updated',
    targetAdminId: userId,
    details: { metadata },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return new Response(JSON.stringify({ 
    success: true,
    userId,
    message: 'User updated successfully'
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
  });
}

/**
 * Deactivate user account
 */
async function deactivateUser(supabase: any, body: any, rateLimitHeaders: any, caller: Caller | null, req: Request): Promise<Response> {
  const { user_id, email } = body;

  if (!user_id && !email) {
    return new Response(JSON.stringify({ 
      error: 'User ID or email is required',
      code: 'MISSING_IDENTIFIER'
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  console.log(`[user-management] Deactivating user: ${user_id || email}`);

  let userId = user_id;

  // If only email provided, get user ID
  if (!userId && email) {
    const { data: users } = await supabase.auth.admin.listUsers();
    const user = users?.users.find((u: any) => u.email === email);
    if (!user) {
      return new Response(JSON.stringify({ 
        error: 'User not found',
        code: 'USER_NOT_FOUND'
      }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
      });
    }
    userId = user.id;
  }

  // Never deactivate the last active super_admin.
  const deacLockout = await guardLastSuperAdmin(supabase, userId, { deactivating: true });
  if (deacLockout) return addCors(deacLockout, { ...corsHeaders, ...rateLimitHeaders });

  // Delete user (soft delete in Supabase means disabling)
  const { error: deleteError } = await supabase.auth.admin.deleteUser(userId);

  if (deleteError) {
    console.error('[user-management] Error deactivating user:', deleteError);
    return new Response(JSON.stringify({ 
      error: 'Failed to deactivate user',
      code: 'DEACTIVATE_ERROR',
      details: deleteError.message
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  await auditAdminAction({
    caller,
    action: 'user_deactivated',
    targetAdminId: userId,
    details: { requested_by_email: caller?.email ?? null },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return new Response(JSON.stringify({ 
    success: true,
    userId,
    message: 'User deactivated successfully'
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
  });
}

/**
 * List users with optional filters
 */
async function listUsers(supabase: any, body: any, rateLimitHeaders: any): Promise<Response> {
  const { tenant_id, role, limit = 100 } = body;

  console.log(`[user-management] Listing users with filters:`, { tenant_id, role, limit });

  // Get all users from auth
  const { data: authData, error: authError } = await supabase.auth.admin.listUsers();

  if (authError) {
    console.error('[user-management] Error fetching users:', authError);
    return new Response(JSON.stringify({ 
      error: 'Failed to fetch users',
      code: 'FETCH_ERROR'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
    });
  }

  let users = authData.users;

  // Filter by tenant_id if provided
  if (tenant_id) {
    users = users.filter((u: any) => u.user_metadata?.tenant_id === tenant_id);
  }

  // Apply limit
  users = users.slice(0, limit);

  // Format response
  const formattedUsers = users.map((u: any) => ({
    id: u.id,
    email: u.email,
    created_at: u.created_at,
    email_confirmed_at: u.email_confirmed_at,
    user_metadata: u.user_metadata
  }));

  return new Response(JSON.stringify({ 
    users: formattedUsers,
    total: formattedUsers.length
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders, ...rateLimitHeaders }
  });
}

/**
 * Generate a secure random password
 */
function generateSecurePassword(): string {
  const length = 16;
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let password = '';
  
  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * charset.length);
    password += charset[randomIndex];
  }
  
  return password;
}

serve(handler);
