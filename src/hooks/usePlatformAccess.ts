import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import {
  FALLBACK_ROLES,
  PLATFORM_MODULES,
  type PlatformModule,
  type PlatformRole,
} from '@/lib/access/platformModules';

interface PlatformAccess {
  role: string | null;
  isOwner: boolean;
  modules: PlatformModule[];
  catalogueAvailable: boolean;
}

// platform_roles / platform_role_modules are not in the generated Supabase types yet.
const rolesTable = () => supabase.from('platform_roles' as never);
const roleModulesTable = () => supabase.from('platform_role_modules' as never);

/**
 * What the signed-in platform admin may open.
 *
 * The role comes from the caller's own admin_users row (readable under RLS). The
 * module list comes from the role catalogue in the database. This hook only decides
 * what the portal shows; the database and the edge functions enforce access on their
 * side whatever the browser does.
 *
 * If the catalogue cannot be read, an owner keeps full access (the behaviour before
 * the catalogue existed) and any other role is limited to the overview.
 */
export const usePlatformAccess = () => {
  const { user } = useAuth();

  const query = useQuery({
    // The user id is part of the key so one admin's answer is never reused for another.
    queryKey: ['platform-access', user?.id ?? null],
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<PlatformAccess> => {
      const { data: adminRow, error: adminError } = await supabase
        .from('admin_users')
        .select('role, is_active')
        .eq('id', user!.id)
        .eq('is_active', true)
        .maybeSingle();

      if (adminError) throw adminError;
      const role = adminRow?.role ?? null;
      if (!role) return { role: null, isOwner: false, modules: [], catalogueAvailable: false };

      const [{ data: roleRow, error: roleError }, { data: moduleRows, error: moduleError }] = await Promise.all([
        rolesTable().select('role_key, is_owner').eq('role_key', role).maybeSingle(),
        roleModulesTable().select('module_key').eq('role_key', role),
      ]);

      if (roleError || moduleError || !roleRow) {
        const fallbackOwner = FALLBACK_ROLES.some(r => r.role_key === role && r.is_owner);
        return {
          role,
          isOwner: fallbackOwner,
          modules: fallbackOwner ? [...PLATFORM_MODULES] : ['overview'],
          catalogueAvailable: false,
        };
      }

      const isOwner = (roleRow as unknown as { is_owner: boolean }).is_owner === true;
      const granted = ((moduleRows || []) as unknown as { module_key: string }[])
        .map(m => m.module_key)
        .filter((m): m is PlatformModule => (PLATFORM_MODULES as readonly string[]).includes(m));

      return {
        role,
        isOwner,
        modules: isOwner ? [...PLATFORM_MODULES] : granted,
        catalogueAvailable: true,
      };
    },
  });

  const access = query.data;
  const can = (module: PlatformModule): boolean =>
    !!access && (access.isOwner || access.modules.includes(module));

  return {
    role: access?.role ?? null,
    isOwner: access?.isOwner ?? false,
    modules: access?.modules ?? [],
    catalogueAvailable: access?.catalogueAvailable ?? false,
    can,
    isLoading: query.isLoading,
    error: query.error,
  };
};

/** The role catalogue with each role's modules (for the Admin Users screen). */
export const usePlatformRoleCatalogue = () =>
  useQuery({
    queryKey: ['platform-role-catalogue'],
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<{ roles: PlatformRole[]; modulesByRole: Record<string, PlatformModule[]>; fromDatabase: boolean }> => {
      const [{ data: roles, error: rolesError }, { data: modules, error: modulesError }] = await Promise.all([
        rolesTable()
          .select('role_key, display_name, description, sort_order, is_owner, is_assignable')
          .order('sort_order', { ascending: true }),
        roleModulesTable().select('role_key, module_key'),
      ]);

      if (rolesError || modulesError || !roles || (roles as unknown[]).length === 0) {
        return {
          roles: FALLBACK_ROLES,
          modulesByRole: { super_admin: [...PLATFORM_MODULES] },
          fromDatabase: false,
        };
      }

      const modulesByRole: Record<string, PlatformModule[]> = {};
      for (const row of (modules || []) as unknown as { role_key: string; module_key: string }[]) {
        if (!(PLATFORM_MODULES as readonly string[]).includes(row.module_key)) continue;
        (modulesByRole[row.role_key] ||= []).push(row.module_key as PlatformModule);
      }
      const typedRoles = roles as unknown as PlatformRole[];
      for (const r of typedRoles) {
        if (r.is_owner) modulesByRole[r.role_key] = [...PLATFORM_MODULES];
      }
      return { roles: typedRoles, modulesByRole, fromDatabase: true };
    },
  });
