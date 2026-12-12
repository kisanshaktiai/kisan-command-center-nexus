
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, AlertCircle, Rocket } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useNotifications } from '@/hooks/useNotifications';
import { useTranslation } from 'react-i18next';

interface ReviewGoLiveStepProps {
  tenantId: string;
  onComplete: (data: any) => void | Promise<void>;
  data: any;
  onDataChange: (data: any) => void;
}

interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  status: 'complete' | 'incomplete' | 'warning';
  required: boolean;
}

// Answer of the database function tenant_activation_readiness(tenant).
interface ActivationReadiness {
  ready: boolean;
  missing: string[];
  required_steps: string[];
}

export const ReviewGoLiveStep: React.FC<ReviewGoLiveStepProps> = ({
  tenantId,
  onComplete
}) => {
  const { t } = useTranslation('admin');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isGoingLive, setIsGoingLive] = useState(false);
  const { showSuccess, showError } = useNotifications();

  const stepTitle = (stepName: string) =>
    t(`tenantOnboarding.steps.${stepName}`, { defaultValue: stepName.replace(/_/g, ' ') });

  const missingText = (missing: string[]) =>
    missing
      .map(key => t(`tenantOnboarding.activation.missing.${key}`, { defaultValue: stepTitle(key) }))
      .join(', ');

  useEffect(() => {
    if (!tenantId || tenantId.trim() === '') {
      setIsLoading(false);
      return;
    }
    loadGoLiveChecklist();
  }, [tenantId]);

  const loadGoLiveChecklist = async () => {
    try {
      setIsLoading(true);

      // What is needed to activate is decided by the database (tenant_activation_readiness):
      // Company Profile, Billing Plan and Feature Selection saved, and the features stored.
      const { data: readinessData, error: readinessError } = await supabase.rpc(
        'tenant_activation_readiness' as never,
        { p_tenant_id: tenantId } as never
      );
      if (readinessError) throw readinessError;
      const readiness = readinessData as unknown as ActivationReadiness;
      const missing = readiness?.missing || [];
      const requiredSteps = readiness?.required_steps || [];

      const requiredItems: ChecklistItem[] = requiredSteps.map(stepName => ({
        id: stepName,
        title: stepTitle(stepName),
        description: missing.includes(stepName)
          ? t('tenantOnboarding.activation.stepNotSaved')
          : t('tenantOnboarding.activation.stepSaved'),
        status: missing.includes(stepName) ? 'incomplete' : 'complete',
        required: true
      }));

      // Anything else the database still misses (no workflow, plan or features not stored).
      missing
        .filter(key => !requiredSteps.includes(key))
        .forEach(key => {
          requiredItems.push({
            id: key,
            title: t(`tenantOnboarding.activation.missing.${key}`, { defaultValue: key }),
            description: t('tenantOnboarding.activation.neededToActivate'),
            status: 'incomplete',
            required: true
          });
        });

      // Optional items: shown for the review, never block activation.
      const { data: branding } = await supabase
        .from('tenant_branding')
        .select('app_name')
        .eq('tenant_id', tenantId)
        .maybeSingle();

      const { data: domains } = await supabase
        .from('tenant_domains')
        .select('domain_verified')
        .eq('tenant_id', tenantId);

      const { data: invitations } = await supabase
        .from('user_invitations')
        .select('id')
        .eq('tenant_id', tenantId);

      const domainVerified = !!domains && domains.some(d => d.domain_verified === true);

      const optionalItems: ChecklistItem[] = [
        {
          id: 'branding',
          title: t('tenantOnboarding.activation.optional.brandingTitle'),
          description: t('tenantOnboarding.activation.optional.brandingDescription'),
          status: branding?.app_name ? 'complete' : 'warning',
          required: false
        },
        {
          id: 'domain',
          title: t('tenantOnboarding.activation.optional.domainTitle'),
          description: t('tenantOnboarding.activation.optional.domainDescription'),
          status: domainVerified ? 'complete' : 'warning',
          required: false
        },
        {
          id: 'users',
          title: t('tenantOnboarding.activation.optional.usersTitle'),
          description: t('tenantOnboarding.activation.optional.usersDescription'),
          status: invitations && invitations.length > 0 ? 'complete' : 'warning',
          required: false
        }
      ];

      setChecklist([...requiredItems, ...optionalItems]);
      setIsReady(!!readiness?.ready);
    } catch (error: any) {
      console.error('Error loading go-live checklist:', error);
      showError(t('tenantOnboarding.activation.loadFailed'), { description: error?.message || String(error) });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoLive = async () => {
    try {
      setIsGoingLive(true);

      // One server function checks again, activates the tenant, closes onboarding and
      // writes the audit log. The browser no longer sets the status itself.
      const { data: result, error } = await supabase.rpc(
        'activate_tenant' as never,
        { p_tenant_id: tenantId, p_note: null } as never
      );
      if (error) throw error;

      const answer = result as unknown as { success: boolean; code?: string; error?: string; missing?: string[] };
      if (!answer?.success) {
        if (answer?.code === 'NOT_READY') {
          await loadGoLiveChecklist();
          showError(t('tenantOnboarding.activation.notReady'), {
            description: missingText(answer.missing || [])
          });
          return;
        }
        const reason = answer?.code
          ? t(`tenantOnboarding.activation.codes.${answer.code}`, { defaultValue: answer.error || answer.code })
          : answer?.error;
        throw new Error(reason || t('tenantOnboarding.activation.failed'));
      }

      const completionData = {
        goLiveDate: new Date().toISOString(),
        checklistResults: checklist,
        status: 'active',
        completedAt: new Date().toISOString()
      };

      showSuccess(t('tenantOnboarding.activation.activated'));
      await onComplete(completionData);
    } catch (error: any) {
      console.error('Error going live:', error);
      showError(t('tenantOnboarding.activation.failed'), { description: error?.message || String(error) });
    } finally {
      setIsGoingLive(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'complete':
        return <CheckCircle className="w-5 h-5 text-success" />;
      case 'warning':
        return <AlertCircle className="w-5 h-5 text-muted-foreground" />;
      default:
        return <XCircle className="w-5 h-5 text-destructive" />;
    }
  };

  const getStatusBadge = (item: ChecklistItem) => {
    if (item.status === 'complete') {
      return <Badge variant="default">{t('tenantOnboarding.activation.badgeDone')}</Badge>;
    }
    if (!item.required) {
      return <Badge variant="secondary">{t('tenantOnboarding.optional')}</Badge>;
    }
    return <Badge variant="destructive">{t('tenantOnboarding.required')}</Badge>;
  };

  if (!tenantId || tenantId.trim() === '') {
    return (
      <div className="text-center py-12">
        <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
        <p className="text-sm text-muted-foreground">{t('tenantOnboarding.errorNoTenant')}</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold">{t('tenantOnboarding.steps.review_and_go_live')}</h3>
          <p className="text-muted-foreground">{t('tenantOnboarding.activation.loading')}</p>
        </div>
        <div className="animate-pulse space-y-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-16 bg-muted rounded-lg"></div>
          ))}
        </div>
      </div>
    );
  }

  const requiredItems = checklist.filter(item => item.required);
  const optionalItems = checklist.filter(item => !item.required);
  const requiredComplete = requiredItems.filter(item => item.status === 'complete').length;

  const renderItem = (item: ChecklistItem) => (
    <div key={item.id} className="flex items-center justify-between p-4 border rounded-lg">
      <div className="flex items-center gap-3">
        {getStatusIcon(item.status)}
        <div>
          <h4 className="font-medium">{item.title}</h4>
          <p className="text-sm text-muted-foreground">{item.description}</p>
        </div>
      </div>
      {getStatusBadge(item)}
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold">{t('tenantOnboarding.steps.review_and_go_live')}</h3>
        <p className="text-muted-foreground">{t('tenantOnboarding.activation.intro')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Rocket className="w-5 h-5" />
            {t('tenantOnboarding.activation.requiredTitle')}
          </CardTitle>
          <CardDescription>{t('tenantOnboarding.activation.requiredDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {requiredItems.map(renderItem)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('tenantOnboarding.activation.optionalTitle')}</CardTitle>
          <CardDescription>{t('tenantOnboarding.activation.optionalDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {optionalItems.map(renderItem)}
        </CardContent>
      </Card>

      <div className="p-4 bg-muted rounded-lg">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">
              {t('tenantOnboarding.activation.requiredCount', { done: requiredComplete, total: requiredItems.length })}
            </p>
            <p className="text-sm text-muted-foreground">
              {isReady ? t('tenantOnboarding.activation.ready') : t('tenantOnboarding.activation.notReadyHint')}
            </p>
          </div>
          <Button onClick={handleGoLive} disabled={!isReady || isGoingLive}>
            {isGoingLive ? t('tenantOnboarding.activation.activating') : t('tenantOnboarding.activation.goLive')}
          </Button>
        </div>
      </div>
    </div>
  );
};
