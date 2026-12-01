import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Clock, AlertCircle, ArrowLeft, ArrowRight, Sparkles, RefreshCw, Circle } from 'lucide-react';
import { CompanyProfileStep } from './steps/CompanyProfileStep';
import { EnhancedBrandingStep } from './steps/EnhancedBrandingStep';
import { EnhancedUsersRolesStep } from './steps/EnhancedUsersRolesStep';
import { BillingPlanStep } from './steps/BillingPlanStep';
import { FeatureSelectionStep } from './steps/FeatureSelectionStep';
import { DomainWhitelabelStep } from './steps/DomainWhitelabelStep';
import { ReviewGoLiveStep } from './steps/ReviewGoLiveStep';
import { useSimpleTenantData } from '@/hooks/useSimpleTenantData';
import { useOnboardingWorkflow } from '@/hooks/useOnboardingWorkflow';
import { OnboardingErrorBoundary } from './OnboardingErrorBoundary';

interface ConsolidatedTenantOnboardingWizardProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
  workflowId?: string;
  // Open the wizard on this step (step_number); otherwise on the first unfinished step.
  initialStepNumber?: number;
}

// Comprehensive step components mapping with normalized keys
const STEP_COMPONENTS: Record<string, React.ComponentType<any>> = {
  // Company Profile / Business Verification variations
  'company-profile': CompanyProfileStep,
  'company_profile': CompanyProfileStep,
  'business-verification': CompanyProfileStep,
  'business_verification': CompanyProfileStep,
  'business-profile': CompanyProfileStep,
  'business_profile': CompanyProfileStep,
  
  // Branding variations
  'branding': EnhancedBrandingStep,
  'branding-design': EnhancedBrandingStep,
  'branding_design': EnhancedBrandingStep,
  'enhanced-branding': EnhancedBrandingStep,
  'enhanced_branding': EnhancedBrandingStep,
  'customization': EnhancedBrandingStep,
  'app-branding': EnhancedBrandingStep,
  'app_branding': EnhancedBrandingStep,
  
  // Users and Roles variations
  'users-roles': EnhancedUsersRolesStep,
  'users_roles': EnhancedUsersRolesStep,
  'team-setup': EnhancedUsersRolesStep,
  'team_setup': EnhancedUsersRolesStep,
  'team-permissions': EnhancedUsersRolesStep,
  'team_permissions': EnhancedUsersRolesStep,
  'user-management': EnhancedUsersRolesStep,
  'user_management': EnhancedUsersRolesStep,
  'enhanced-users-roles': EnhancedUsersRolesStep,
  'enhanced_users_roles': EnhancedUsersRolesStep,
  
  // Feature selection (tenant features from the plan, adjusted per tenant)
  'feature_selection': FeatureSelectionStep,
  'feature-selection': FeatureSelectionStep,
  'features': FeatureSelectionStep,

  // Billing variations
  'billing': BillingPlanStep,
  'billing-plan': BillingPlanStep,
  'billing_plan': BillingPlanStep,
  'subscription': BillingPlanStep,
  'subscription-plan': BillingPlanStep,
  'subscription_plan': BillingPlanStep,
  'plan-selection': BillingPlanStep,
  'plan_selection': BillingPlanStep,
  
  // Domain and White-label variations
  'domain': DomainWhitelabelStep,
  'domain-setup': DomainWhitelabelStep,
  'domain_setup': DomainWhitelabelStep,
  'domain-whitelabel': DomainWhitelabelStep,
  'domain_whitelabel': DomainWhitelabelStep,
  'domain-configuration': DomainWhitelabelStep,
  'domain_configuration': DomainWhitelabelStep,
  'whitelabel': DomainWhitelabelStep,
  'white-label': DomainWhitelabelStep,
  'white_label': DomainWhitelabelStep,
  
  // Review and Go Live variations
  'review': ReviewGoLiveStep,
  'review-launch': ReviewGoLiveStep,
  'review_launch': ReviewGoLiveStep,
  'review-go-live': ReviewGoLiveStep,
  'review_go_live': ReviewGoLiveStep,
  'go-live': ReviewGoLiveStep,
  'go_live': ReviewGoLiveStep,
  'launch': ReviewGoLiveStep,
  'final-review': ReviewGoLiveStep,
  'final_review': ReviewGoLiveStep
};

// Keys the workflow start function writes into step_data from the step template.
// Everything else in step_data is what the step's own form saved.
const TEMPLATE_STEP_DATA_KEYS = [
  'help_text',
  'is_required',
  'template_id',
  'default_data',
  'estimated_time',
  'template_version',
  'validation_schema'
];

const normalizeStepName = (stepName: string): string => {
  if (!stepName) return '';

  return stepName
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/_/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
};

const humanizeStepName = (stepName: string): string => {
  const words = normalizeStepName(stepName).split('-').filter(Boolean).join(' ');
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
};

const isPlainObject = (value: unknown): value is Record<string, any> =>
  !!value && typeof value === 'object' && !Array.isArray(value) && !('nativeEvent' in (value as object));

// What the step's form saved earlier, without the template keys.
const savedFormData = (stepData: unknown): Record<string, any> => {
  if (!isPlainObject(stepData)) return {};
  const result: Record<string, any> = {};
  Object.keys(stepData).forEach(key => {
    if (!TEMPLATE_STEP_DATA_KEYS.includes(key)) result[key] = stepData[key];
  });
  return result;
};

const resolveStepComponent = (stepName: string): React.ComponentType<any> | undefined => {
  if (!stepName) return undefined;

  const normalized = normalizeStepName(stepName);
  const exact =
    STEP_COMPONENTS[stepName] ||
    STEP_COMPONENTS[normalized] ||
    STEP_COMPONENTS[normalized.replace(/-/g, '_')];
  if (exact) return exact;

  // Partial matches for older step names
  const stepLower = stepName.toLowerCase();

  if (stepLower.includes('company') || stepLower.includes('profile') || stepLower.includes('business')) {
    return CompanyProfileStep;
  }
  if (stepLower.includes('brand') || stepLower.includes('design') || stepLower.includes('custom')) {
    return EnhancedBrandingStep;
  }
  if (stepLower.includes('user') || stepLower.includes('role') || stepLower.includes('team') || stepLower.includes('permission')) {
    return EnhancedUsersRolesStep;
  }
  if (stepLower.includes('billing') || stepLower.includes('plan') || stepLower.includes('subscription')) {
    return BillingPlanStep;
  }
  if (stepLower.includes('domain') || stepLower.includes('white') || stepLower.includes('label')) {
    return DomainWhitelabelStep;
  }
  if (stepLower.includes('review') || stepLower.includes('launch') || stepLower.includes('live') || stepLower.includes('final')) {
    return ReviewGoLiveStep;
  }

  // A step with no screen is shown as such (the "no screen" panel below).
  // It is never shown as the Company Profile form: saving that form under another
  // step's name marked feature_selection / data_import as completed with company data.
  return undefined;
};

export const ConsolidatedTenantOnboardingWizard: React.FC<ConsolidatedTenantOnboardingWizardProps> = ({
  isOpen,
  onClose,
  tenantId,
  workflowId: initialWorkflowId,
  initialStepNumber
}) => {
  const { t } = useTranslation('admin');
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  // What the admin has typed in this session, per step, before it is saved.
  const [stepData, setStepData] = useState<Record<string, any>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const positionedWorkflowRef = useRef<string | null>(null);
  const currentStepIdRef = useRef<string>('');

  const hasTenantId = !!tenantId && tenantId.trim() !== '';

  // Single source of truth for tenant data
  const {
    data: tenantInfo,
    isLoading: tenantLoading,
    error: tenantError
  } = useSimpleTenantData({
    tenantId,
    enabled: isOpen && hasTenantId
  });

  // Single source of truth for workflow data
  const {
    workflow,
    steps,
    isLoading: workflowLoading,
    error: workflowError,
    updateStepStatus,
    retryInitialization
  } = useOnboardingWorkflow({
    tenantId,
    workflowId: initialWorkflowId,
    autoCreate: true
  });

  const transformedSteps = useMemo(() => {
    if (!steps || steps.length === 0) return [];

    return steps.map((dbStep, index) => {
      const templateData = isPlainObject(dbStep.step_data) ? dbStep.step_data : {};
      const id = normalizeStepName(dbStep.step_name) || `step-${index}`;
      const helpText = typeof templateData.help_text === 'string' ? templateData.help_text : '';

      return {
        id,
        name: dbStep.step_name,
        title: t(`tenantOnboarding.steps.${id.replace(/-/g, '_')}`, {
          defaultValue: humanizeStepName(dbStep.step_name) || t('tenantOnboarding.stepNumber', { number: dbStep.step_number })
        }),
        description: helpText,
        status: dbStep.step_status || 'pending',
        component: resolveStepComponent(dbStep.step_name),
        isRequired: templateData.is_required !== false,
        helpText: helpText || undefined,
        savedData: savedFormData(dbStep.step_data),
        dbStepNumber: dbStep.step_number
      };
    });
  }, [steps, t]);

  // A new session, or another workflow: forget what was typed for the previous one.
  useEffect(() => {
    setStepData({});
    setSaveError(null);
    positionedWorkflowRef.current = null;
  }, [isOpen, tenantId, initialWorkflowId, initialStepNumber]);

  // Open the wizard on the asked step, else on the first step that is not done yet; once per opening.
  useEffect(() => {
    if (!workflow?.id || transformedSteps.length === 0) return;
    if (positionedWorkflowRef.current === workflow.id) return;
    positionedWorkflowRef.current = workflow.id;

    const asked = initialStepNumber
      ? transformedSteps.findIndex(s => s.dbStepNumber === initialStepNumber)
      : -1;
    if (asked !== -1) {
      setCurrentStepIndex(asked);
      return;
    }
    const firstOpen = transformedSteps.findIndex(s => s.status !== 'completed' && s.status !== 'skipped');
    setCurrentStepIndex(firstOpen === -1 ? transformedSteps.length - 1 : firstOpen);
  }, [workflow?.id, transformedSteps, initialStepNumber]);

  // Only finished steps count. A step that is merely open is not progress.
  const doneCount = useMemo(
    () => transformedSteps.filter(s => s.status === 'completed' || s.status === 'skipped').length,
    [transformedSteps]
  );
  const currentProgress = transformedSteps.length === 0
    ? 0
    : Math.round((doneCount / transformedSteps.length) * 100);

  const safeIndex = Math.min(currentStepIndex, Math.max(transformedSteps.length - 1, 0));
  const currentStep = transformedSteps[safeIndex];
  const CurrentStepComponent = currentStep?.component;
  currentStepIdRef.current = currentStep?.id || '';

  // Saved data first, then whatever was typed in this session on top of it.
  const currentStepFormData = useMemo(
    () => ({ ...(currentStep?.savedData || {}), ...(currentStep ? stepData[currentStep.id] || {} : {}) }),
    [currentStep, stepData]
  );

  const handleStepComplete = useCallback(async (data?: any) => {
    const index = safeIndex;
    const step = transformedSteps[index];
    if (!step || isSaving) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      await updateStepStatus(step.dbStepNumber, 'completed', isPlainObject(data) ? data : {});
      // Move on only after the save went through, and only if the admin is still on this step.
      setCurrentStepIndex(current =>
        current === index && index < transformedSteps.length - 1 ? index + 1 : current
      );
    } catch (error: any) {
      setSaveError(error?.message || t('tenantOnboarding.saveFailedGeneric'));
    } finally {
      setIsSaving(false);
    }
  }, [safeIndex, transformedSteps, updateStepStatus, isSaving, t]);

  const goToStep = useCallback((index: number) => {
    setSaveError(null);
    setCurrentStepIndex(index);
  }, []);

  const handleNextStep = useCallback(() => {
    if (safeIndex < transformedSteps.length - 1) goToStep(safeIndex + 1);
  }, [safeIndex, transformedSteps.length, goToStep]);

  const handlePreviousStep = useCallback(() => {
    if (safeIndex > 0) goToStep(safeIndex - 1);
  }, [safeIndex, goToStep]);

  const handleStepClick = useCallback((index: number) => {
    const step = transformedSteps[index];
    if (!step) return;

    // Allow navigation to completed steps or adjacent steps
    const canNavigate = step.status === 'completed' ||
                       step.status === 'skipped' ||
                       Math.abs(index - safeIndex) <= 1;

    if (canNavigate) goToStep(index);
  }, [transformedSteps, safeIndex, goToStep]);

  // Stable identity: step screens list this in their effect dependencies.
  const handleDataChange = useCallback((data: any) => {
    const stepId = currentStepIdRef.current;
    if (!stepId) return;
    setStepData(prev => ({ ...prev, [stepId]: data }));
  }, []);

  const getStatusIcon = useCallback((status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-success" />;
      case 'in_progress':
        return <Clock className="w-4 h-4 text-info" />;
      case 'failed':
        return <AlertCircle className="w-4 h-4 text-destructive" />;
      case 'skipped':
        return <CheckCircle className="w-4 h-4 text-muted-foreground" />;
      default:
        return <Circle className="w-4 h-4 text-muted-foreground" />;
    }
  }, []);

  const handleOpenChange = useCallback((open: boolean) => {
    if (!open) onClose();
  }, [onClose]);

  const isLoading = workflowLoading || tenantLoading;
  const hasError = !!workflowError || !!tenantError || !hasTenantId;

  // Mounted by the page even while closed: nothing to draw then.
  if (!isOpen) return null;

  if (isLoading) {
    return (
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-6xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{t('tenantOnboarding.loadingTitle')}</DialogTitle>
            <DialogDescription>
              {tenantLoading ? t('tenantOnboarding.loadingTenant') : t('tenantOnboarding.loadingWorkflow')}
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (hasError) {
    let errorMessage = t('tenantOnboarding.errorUnknown');
    if (!hasTenantId) {
      errorMessage = t('tenantOnboarding.errorNoTenant');
    } else if (workflowError) {
      errorMessage = workflowError;
    } else if (tenantError?.message) {
      errorMessage = tenantError.message;
    }

    return (
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-6xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{t('tenantOnboarding.errorTitle')}</DialogTitle>
            <DialogDescription>{t('tenantOnboarding.errorDescription')}</DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center py-12">
            <div className="text-center space-y-4">
              <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
              <p className="text-sm text-muted-foreground">{errorMessage}</p>
              <div className="flex justify-center gap-2">
                {hasTenantId && (
                  <Button onClick={retryInitialization}>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    {t('tenantOnboarding.retry')}
                  </Button>
                )}
                <Button variant="outline" onClick={onClose}>
                  {t('tenantOnboarding.close')}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (transformedSteps.length === 0) {
    return (
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-6xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{t('tenantOnboarding.noStepsTitle')}</DialogTitle>
            <DialogDescription>{t('tenantOnboarding.noStepsDescription')}</DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center py-12">
            <Button onClick={retryInitialization}>
              <RefreshCw className="w-4 h-4 mr-2" />
              {t('tenantOnboarding.reloadSteps')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // A cancelled (replaced by Restart) or completed workflow is history: no step forms.
  if (workflow?.status === 'cancelled' || workflow?.status === 'completed') {
    return (
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{t('tenantOnboarding.closedTitle')}</DialogTitle>
            <DialogDescription>
              {workflow.status === 'cancelled'
                ? t('tenantOnboarding.closedCancelled')
                : t('tenantOnboarding.closedCompleted')}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>
              {t('tenantOnboarding.close')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const currentIsDone = currentStep?.status === 'completed' || currentStep?.status === 'skipped';
  const isLastStep = safeIndex === transformedSteps.length - 1;

  // Show main wizard interface
  return (
    <OnboardingErrorBoundary>
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent
          className="max-w-7xl max-h-[95vh] flex flex-col"
          // A click outside the wizard must not throw away a half-filled step.
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader className="border-b pb-4">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="flex items-center gap-2 text-xl">
                  <Sparkles className="w-6 h-6 text-primary" />
                  {t('tenantOnboarding.title')}
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground mt-1">
                  {tenantInfo?.name || ''}
                  {tenantInfo?.subscription_plan
                    ? ` • ${t('tenantOnboarding.plan', { plan: String(tenantInfo.subscription_plan).replace(/_/g, ' ') })}`
                    : ''}
                </DialogDescription>
              </div>
              <div className="text-right text-sm font-medium">
                {t('tenantOnboarding.stepsDone', { done: doneCount, total: transformedSteps.length })}
              </div>
            </div>
            <Progress value={currentProgress} className="w-full h-2" />
          </DialogHeader>

          <div className="flex flex-1 gap-6 overflow-hidden">
            {/* Steps Sidebar */}
            <div className="w-72 shrink-0 space-y-2 overflow-y-auto pr-2">
              {transformedSteps.map((step, index) => (
                <button
                  type="button"
                  key={`${step.dbStepNumber}-${step.id}`}
                  aria-current={index === safeIndex ? 'step' : undefined}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    index === safeIndex
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:bg-muted/50'
                  }`}
                  onClick={() => handleStepClick(index)}
                >
                  <div className="flex items-start gap-3">
                    <div className="pt-0.5">{getStatusIcon(step.status)}</div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm truncate">
                        {index + 1}. {step.title}
                      </div>
                      {step.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {step.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-1 mt-2">
                        <Badge
                          variant={step.status === 'completed' ? 'default' : step.status === 'skipped' ? 'secondary' : 'outline'}
                          className="text-xs"
                        >
                          {t(`tenantOnboarding.status.${step.status}`, { defaultValue: step.status.replace(/_/g, ' ') })}
                        </Badge>
                        {/* Required steps are needed to activate the tenant; optional ones never block. */}
                        <Badge variant={step.isRequired ? 'secondary' : 'outline'} className="text-xs">
                          {step.isRequired ? t('tenantOnboarding.required') : t('tenantOnboarding.optional')}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto">
                <div className="max-w-4xl mx-auto p-6 space-y-4">
                  {saveError && (
                    <div role="alert" className="flex items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4">
                      <AlertCircle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                      <div className="text-sm">
                        <div className="font-medium">{t('tenantOnboarding.stepNotSaved')}</div>
                        <div className="text-muted-foreground mt-1">{saveError}</div>
                      </div>
                    </div>
                  )}

                  {CurrentStepComponent && currentStep ? (
                    <CurrentStepComponent
                      key={`${workflow?.id || 'workflow'}-${currentStep.dbStepNumber}`}
                      tenantId={tenantId}
                      onComplete={handleStepComplete}
                      data={currentStepFormData}
                      onDataChange={handleDataChange}
                      helpText={currentStep.helpText}
                      tenantInfo={tenantInfo}
                    />
                  ) : (
                    <div className="text-center py-12">
                      <AlertCircle className="w-12 h-12 text-warning mx-auto mb-4" />
                      <h3 className="text-lg font-medium mb-2">{t('tenantOnboarding.noScreenTitle')}</h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        {t('tenantOnboarding.noScreenStep', { step: currentStep?.name || '' })}
                      </p>
                      <p className="text-sm text-muted-foreground mb-4">
                        {t('tenantOnboarding.noScreenHelp')}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Navigation Footer */}
              <div className="border-t bg-background">
                <div className="flex justify-between items-center p-4">
                  <Button
                    variant="outline"
                    onClick={handlePreviousStep}
                    disabled={safeIndex === 0 || isSaving}
                    className="flex items-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    {t('tenantOnboarding.previous')}
                  </Button>

                  <div className="text-center">
                    <div className="font-medium text-sm">
                      {t('tenantOnboarding.stepOf', { current: safeIndex + 1, total: transformedSteps.length })}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {isSaving
                        ? t('tenantOnboarding.saving')
                        : currentIsDone
                        ? t('tenantOnboarding.stepSaved')
                        : t('tenantOnboarding.stepNotSavedYet')}
                    </div>
                  </div>

                  {isLastStep ? (
                    <Button variant="outline" onClick={onClose} disabled={isSaving}>
                      {t('tenantOnboarding.close')}
                    </Button>
                  ) : (
                    <Button
                      variant={currentIsDone ? 'default' : 'outline'}
                      onClick={handleNextStep}
                      disabled={isSaving}
                      className="flex items-center gap-2"
                    >
                      {currentIsDone ? t('tenantOnboarding.next') : t('tenantOnboarding.nextWithoutSaving')}
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </OnboardingErrorBoundary>
  );
};
