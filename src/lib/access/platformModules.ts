// Portal modules: the unit of access for platform roles.
// The same keys are stored in the database table platform_role_modules
// (migration 20261129230100_platform_roles_catalogue.sql).

export const PLATFORM_MODULES = [
  'overview',
  'tenants',
  'leads',
  'admin_users',
  'monitoring',
  'ai_control',
  'knowledge',
  'governance',
  'master_data',
  'satellite',
  'billing',
  'configuration',
] as const;

export type PlatformModule = (typeof PLATFORM_MODULES)[number];

export interface PlatformRole {
  role_key: string;
  display_name: string;
  description: string;
  sort_order: number;
  is_owner: boolean;
  is_assignable: boolean;
}

// Used only when the catalogue tables cannot be read (for example before the
// migration is applied). It mirrors the three roles that exist today, so the
// portal behaves exactly as before for the owner.
export const FALLBACK_ROLES: PlatformRole[] = [
  { role_key: 'super_admin', display_name: 'Super Admin', description: 'Full control: tenants, billing, admins, AI, governance', sort_order: 10, is_owner: true, is_assignable: true },
  { role_key: 'platform_admin', display_name: 'Platform Admin', description: 'Portal access; server actions are super-admin only', sort_order: 20, is_owner: false, is_assignable: true },
  { role_key: 'admin', display_name: 'Admin', description: 'Portal access; server actions are super-admin only', sort_order: 30, is_owner: false, is_assignable: true },
];

/** Module that owns a /super-admin route (pathname without query string). */
export function moduleForRoute(pathname: string): PlatformModule {
  const path = pathname.replace(/^\/super-admin/, '').replace(/\/+$/, '') || '/overview';
  if (path.startsWith('/tenant-management') || path.startsWith('/tenant-onboarding')) return 'tenants';
  if (path.startsWith('/lead-management')) return 'leads';
  if (path.startsWith('/admin-user-management')) return 'admin_users';
  if (path.startsWith('/platform-monitoring') || path.startsWith('/backups')) return 'monitoring';
  if (path.startsWith('/ai-control') || path.startsWith('/ai-costs')) return 'ai_control';
  if (path.startsWith('/governance/knowledge')) return 'knowledge';
  if (path.startsWith('/governance')) return 'governance';
  if (path.startsWith('/master-companies') || path.startsWith('/master-products') || path.startsWith('/product-categories')) return 'master_data';
  if (path.startsWith('/ndvi-data-status')) return 'satellite';
  if (path.startsWith('/billing-management') || path.startsWith('/subscription-management') || path.startsWith('/plan-features') || path.startsWith('/activation-codes')) return 'billing';
  if (
    path.startsWith('/feature-flags') || path.startsWith('/white-label') ||
    path.startsWith('/master-themes') || path.startsWith('/tenant-themes')
  ) return 'configuration';
  return 'overview';
}
