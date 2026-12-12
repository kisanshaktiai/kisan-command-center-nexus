// Tenant-level features = the on/off switches of public.tenant_features.
// Which plan includes which feature is data (public.tenant_plan_features); this
// file only groups the switches for display and gives a readable fallback label.

export const TENANT_PLAN_KEYS = ['Kisan_Basic', 'Shakti_Growth', 'AI_Enterprise'] as const;
export type TenantPlanKey = (typeof TENANT_PLAN_KEYS)[number];

export const WHITE_LABEL_LEVELS = ['none', 'branding', 'full'] as const;
export type WhiteLabelLevel = (typeof WHITE_LABEL_LEVELS)[number];

// The white-label switch follows the white-label level, so it is not a tick box.
export const WHITE_LABEL_FEATURE_KEY = 'white_label_mobile_app';

export const TENANT_FEATURE_GROUPS: { group: string; keys: string[] }[] = [
  { group: 'core', keys: ['farmer_management', 'mobile_app', 'ai_chat', 'weather_forecast', 'marketplace', 'community_forum'] },
  { group: 'agri', keys: ['soil_testing', 'satellite_imagery', 'iot_integration', 'drone_monitoring'] },
  { group: 'analytics', keys: ['basic_analytics', 'advanced_analytics', 'predictive_analytics', 'custom_reports'] },
  { group: 'commerce', keys: ['ecommerce', 'inventory_management', 'payment_gateway', 'logistics_tracking', 'promo_enabled'] },
  { group: 'integration', keys: ['api_access', 'webhook_support', 'third_party_integrations'] },
  { group: 'communication', keys: ['sms_notifications', 'whatsapp_integration', 'voice_calls'] },
];

export function groupTenantFeatures(keys: string[]): { group: string; keys: string[] }[] {
  const known = new Set(TENANT_FEATURE_GROUPS.flatMap((g) => g.keys));
  const groups = TENANT_FEATURE_GROUPS
    .map((g) => ({ group: g.group, keys: g.keys.filter((k) => keys.includes(k)) }))
    .filter((g) => g.keys.length > 0);
  const other = keys.filter((k) => !known.has(k) && k !== WHITE_LABEL_FEATURE_KEY).sort();
  if (other.length > 0) groups.push({ group: 'other', keys: other });
  return groups;
}

export function humanizeFeatureKey(key: string): string {
  const text = key.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
