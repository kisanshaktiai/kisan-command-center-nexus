
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ListChecks, RotateCcw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useNotifications } from '@/hooks/useNotifications';
import {
  WHITE_LABEL_FEATURE_KEY,
  WHITE_LABEL_LEVELS,
  WhiteLabelLevel,
  groupTenantFeatures,
  humanizeFeatureKey,
} from '@/lib/features/tenantFeatureCatalogue';

interface FeatureSelectionStepProps {
  tenantId: string;
  onComplete: (data: any) => void;
  data: any;
  onDataChange: (data: any) => void;
}

type FeatureMap = Record<string, boolean>;

// Feature Selection: the tenant's features start from its plan
// (public.tenant_plan_features) and are adjusted per tenant here. Saving goes
// through set_tenant_feature_entitlements, which only a platform admin may call.
export const FeatureSelectionStep: React.FC<FeatureSelectionStepProps> = ({
  tenantId,
  onComplete,
  data,
  onDataChange,
}) => {
  const { t } = useTranslation('admin');
  const { showSuccess, showError } = useNotifications();
  const [plan, setPlan] = useState<string | null>(null);
  const [planDefaults, setPlanDefaults] = useState<FeatureMap>({});
  const [features, setFeatures] = useState<FeatureMap>({});
  const [whiteLabelLevel, setWhiteLabelLevel] = useState<WhiteLabelLevel>('none');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const { data: tenant, error: tenantError } = await supabase
          .from('tenants')
          .select('subscription_plan')
          .eq('id', tenantId)
          .single();
        if (tenantError) throw tenantError;
        const tenantPlan = (tenant?.subscription_plan as string | null) ?? null;

        const { data: defaults, error: defaultsError } = await supabase
          .from('tenant_plan_features' as never)
          .select('feature_key, enabled')
          .eq('plan_key', tenantPlan ?? '');
        if (defaultsError) throw defaultsError;

        const { data: entitlement, error: entitlementError } = await supabase
          .from('tenant_feature_entitlements' as never)
          .select('features, white_label_level')
          .eq('tenant_id', tenantId)
          .maybeSingle();
        if (entitlementError) throw entitlementError;

        if (cancelled) return;
        const defaultMap: FeatureMap = {};
        ((defaults as any[]) || []).forEach((row) => { defaultMap[row.feature_key] = row.enabled === true; });
        const saved = entitlement as { features?: FeatureMap; white_label_level?: WhiteLabelLevel } | null;

        setPlan(tenantPlan);
        setPlanDefaults(defaultMap);
        // A tenant already set up keeps its own choices; otherwise the plan decides.
        setFeatures(saved?.features ? { ...defaultMap, ...saved.features } : defaultMap);
        setWhiteLabelLevel(saved?.white_label_level ?? (defaultMap[WHITE_LABEL_FEATURE_KEY] ? 'full' : 'none'));
      } catch (error) {
        console.error('Error loading tenant features:', error);
        if (!cancelled) setLoadError(error instanceof Error ? error.message : String((error as any)?.message || error));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [tenantId]);

  const groups = useMemo(() => groupTenantFeatures(Object.keys(planDefaults)), [planDefaults]);

  const toggle = (key: string, enabled: boolean) => {
    const next = { ...features, [key]: enabled };
    setFeatures(next);
    onDataChange({ ...data, features: next, whiteLabelLevel });
  };

  const resetToPlan = () => {
    setFeatures(planDefaults);
    setWhiteLabelLevel(planDefaults[WHITE_LABEL_FEATURE_KEY] ? 'full' : 'none');
  };

  const handleSubmit = async () => {
    setIsSaving(true);
    try {
      const { error } = await supabase.rpc('set_tenant_feature_entitlements' as never, {
        p_tenant_id: tenantId,
        p_features: features,
        p_white_label_level: whiteLabelLevel,
      } as never);
      if (error) throw error;
      showSuccess(t('tenantFeatures.saved'));
      onComplete({ plan, features, whiteLabelLevel });
    } catch (error) {
      console.error('Error saving tenant features:', error);
      showError(error instanceof Error ? error.message : String((error as any)?.message || t('tenantFeatures.saveFailed')));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <p className="text-muted-foreground">{t('tenantFeatures.loading')}</p>;
  }

  if (loadError) {
    return <p className="text-destructive">{t('tenantFeatures.loadFailed', { message: loadError })}</p>;
  }

  if (!plan || groups.length === 0) {
    return <p className="text-muted-foreground">{t('tenantFeatures.noPlan')}</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <ListChecks className="h-5 w-5" />
            {t('tenantFeatures.title')}
          </h3>
          <p className="text-muted-foreground">{t('tenantFeatures.description')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{t('tenantFeatures.plan', { plan })}</Badge>
          <Button type="button" variant="outline" size="sm" onClick={resetToPlan}>
            <RotateCcw className="h-4 w-4 mr-2" />
            {t('tenantFeatures.resetToPlan')}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('tenantFeatures.whiteLabel.title')}</CardTitle>
          <CardDescription>{t('tenantFeatures.whiteLabel.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Select value={whiteLabelLevel} onValueChange={(value) => setWhiteLabelLevel(value as WhiteLabelLevel)}>
            <SelectTrigger className="max-w-md">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WHITE_LABEL_LEVELS.map((level) => (
                <SelectItem key={level} value={level}>
                  {t(`tenantFeatures.whiteLabel.levels.${level}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {groups.map(({ group, keys }) => (
        <Card key={group}>
          <CardHeader>
            <CardTitle className="text-base">{t(`tenantFeatures.groups.${group}`)}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {keys.map((key) => (
              <div key={key} className="flex items-center gap-3">
                <Checkbox
                  id={`feature-${key}`}
                  checked={features[key] === true}
                  onCheckedChange={(checked) => toggle(key, checked === true)}
                />
                <Label htmlFor={`feature-${key}`} className="flex items-center gap-2 font-normal">
                  {t(`tenantFeatures.labels.${key}`, { defaultValue: humanizeFeatureKey(key) })}
                  {planDefaults[key] ? (
                    <Badge variant="outline">{t('tenantFeatures.inPlan')}</Badge>
                  ) : features[key] ? (
                    <Badge variant="secondary">{t('tenantFeatures.addOn')}</Badge>
                  ) : null}
                </Label>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}

      <div className="flex justify-end">
        <Button onClick={handleSubmit} disabled={isSaving}>
          {isSaving ? t('tenantFeatures.saving') : t('tenantFeatures.saveAndContinue')}
        </Button>
      </div>
    </div>
  );
};
