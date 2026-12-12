import React from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useNotifications } from '@/hooks/useNotifications';
import {
  TENANT_PLAN_KEYS,
  groupTenantFeatures,
  humanizeFeatureKey,
} from '@/lib/features/tenantFeatureCatalogue';

type Row = { plan_key: string; feature_key: string; enabled: boolean };

// Plan feature matrix: which tenant feature each tenant plan includes by default.
// The data lives in public.tenant_plan_features; onboarding's Feature Selection
// step starts from it.
const TenantPlanFeatures: React.FC = () => {
  const { t } = useTranslation('admin');
  const { showError } = useNotifications();
  const queryClient = useQueryClient();

  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ['tenant-plan-features'],
    queryFn: async () => {
      const { data, error: queryError } = await supabase
        .from('tenant_plan_features' as never)
        .select('plan_key, feature_key, enabled');
      if (queryError) throw queryError;
      return (data as unknown as Row[]) || [];
    },
  });

  const isOn = (plan: string, key: string) =>
    rows.some((r) => r.plan_key === plan && r.feature_key === key && r.enabled);

  const setCell = async (plan: string, key: string, enabled: boolean) => {
    const { error: saveError } = await supabase
      .from('tenant_plan_features' as never)
      .upsert({ plan_key: plan, feature_key: key, enabled, updated_at: new Date().toISOString() } as never, {
        onConflict: 'plan_key,feature_key',
      });
    if (saveError) {
      showError(saveError.message);
      return;
    }
    queryClient.invalidateQueries({ queryKey: ['tenant-plan-features'] });
  };

  const groups = groupTenantFeatures(Array.from(new Set(rows.map((r) => r.feature_key))));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('tenantFeatures.matrix.title')}</CardTitle>
          <CardDescription>{t('tenantFeatures.matrix.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">{t('tenantFeatures.loading')}</p>
          ) : error ? (
            <p className="text-destructive">{t('tenantFeatures.loadFailed', { message: (error as Error).message })}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('tenantFeatures.matrix.feature')}</TableHead>
                  {TENANT_PLAN_KEYS.map((plan) => (
                    <TableHead key={plan} className="text-center">{plan}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map(({ group, keys }) => (
                  <React.Fragment key={group}>
                    <TableRow>
                      <TableCell colSpan={TENANT_PLAN_KEYS.length + 1} className="font-semibold bg-muted">
                        {t(`tenantFeatures.groups.${group}`)}
                      </TableCell>
                    </TableRow>
                    {keys.map((key) => (
                      <TableRow key={key}>
                        <TableCell>{t(`tenantFeatures.labels.${key}`, { defaultValue: humanizeFeatureKey(key) })}</TableCell>
                        {TENANT_PLAN_KEYS.map((plan) => (
                          <TableCell key={plan} className="text-center">
                            <Checkbox
                              checked={isOn(plan, key)}
                              onCheckedChange={(checked) => setCell(plan, key, checked === true)}
                              aria-label={`${plan} ${key}`}
                            />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </React.Fragment>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default TenantPlanFeatures;
