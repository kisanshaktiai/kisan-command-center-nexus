import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { CheckCircle, Clock, AlertCircle, Play, Pause, RotateCcw, RefreshCw, Wand2 } from 'lucide-react';
import { ConsolidatedTenantOnboardingWizard } from '@/components/onboarding/ConsolidatedTenantOnboardingWizard';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNotifications } from '@/hooks/useNotifications';
import { useTranslation } from 'react-i18next';
import { functionErrorReason } from '@/hooks/useOnboardingWorkflow';

interface OnboardingWorkflow {
  id: string;
  tenant_id: string;
  current_step: number;
  total_steps: number;
  status: string;
  started_at: string;
  completed_at: string | null;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
  tenants?: {
    name: string;
    status: string;
    type: string;
    subscription_plan: string;
    onboarding_completed?: boolean | null;
  };
}

interface OnboardingStep {
  id: string;
  workflow_id: string;
  step_number: number;
  step_name: string;
  step_status: 'pending' | 'in_progress' | 'completed' | 'skipped' | 'failed';
  step_data: Record<string, any>;
  validation_errors: any[];
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

interface AvailableTenant {
  id: string;
  name: string;
  status: string;
  subscription_plan: string;
  onboarding_completed?: boolean | null;
}

// Open = still being worked on. Cancelled ones were replaced by Restart; completed ones
// belong to an activated tenant. Both are history and cannot be changed.
const isOpenWorkflow = (workflow: { status: string }) =>
  workflow.status !== 'completed' && workflow.status !== 'cancelled';

interface OnboardingStatusResponse {
  workflow_exists: boolean;
  workflow_status?: string;
  current_step?: number;
  total_steps?: number;
  progress_percentage?: number;
  next_pending_step?: any;
  workflow_id?: string;
  steps?: OnboardingStep[];
}

export default function TenantOnboarding() {
  const [selectedWorkflow, setSelectedWorkflow] = useState<OnboardingWorkflow | null>(null);
  const [selectedTenant, setSelectedTenant] = useState<string>('');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [wizardTenantId, setWizardTenantId] = useState<string>('');
  const [wizardWorkflowId, setWizardWorkflowId] = useState<string>('');
  const [wizardStepNumber, setWizardStepNumber] = useState<number | undefined>(undefined);
  const queryClient = useQueryClient();
  const { showSuccess, showError } = useNotifications();
  const { t } = useTranslation('admin');

  // Fetch onboarding workflows
  const { data: workflows = [], isLoading: workflowsLoading, refetch: refetchWorkflows } = useQuery({
    queryKey: ['onboarding-workflows'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('onboarding_workflows')
        .select(`
          *,
          tenants(name, status, type, subscription_plan, onboarding_completed)
        `)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as OnboardingWorkflow[];
    }
  });

  // Fetch onboarding steps for selected workflow
  const { data: steps = [], isLoading: stepsLoading } = useQuery({
    queryKey: ['onboarding-steps', selectedWorkflow?.id],
    queryFn: async () => {
      if (!selectedWorkflow?.id) return [];
      
      const { data, error } = await supabase
        .from('onboarding_steps')
        .select('*')
        .eq('workflow_id', selectedWorkflow.id)
        .order('step_number');
      
      if (error) throw error;
      
      return data.map(step => ({
        ...step,
        validation_errors: Array.isArray(step.validation_errors) ? 
          step.validation_errors : 
          typeof step.validation_errors === 'string' ? 
            JSON.parse(step.validation_errors) : []
      })) as OnboardingStep[];
    },
    enabled: !!selectedWorkflow?.id
  });

  // Fetch available tenants
  const { data: availableTenants = [], isLoading: tenantsLoading, refetch: refetchTenants } = useQuery({
    queryKey: ['available-tenants'],
    queryFn: async () => {
      // Use direct query instead of RPC to avoid TypeScript issues
      // Tenants that still need onboarding: not onboarded yet, not suspended, archived
      // or cancelled, and without an open workflow (that one is continued from its card).
      const { data, error } = await supabase
        .from('tenants')
        .select('id, name, status, subscription_plan, onboarding_completed')
        .not('status', 'in', '(suspended,archived,cancelled)')
        .order('name');
      
      if (error) throw error;
      
      const { data: openWorkflows, error: workflowsError } = await supabase
        .from('onboarding_workflows')
        .select('tenant_id')
        .not('status', 'in', '(completed,cancelled)');
      if (workflowsError) throw workflowsError;
      
      const withOpenWorkflow = new Set(openWorkflows?.map(w => w.tenant_id) || []);
      
      return (data as AvailableTenant[]).filter(
        tenant => tenant.onboarding_completed !== true && !withOpenWorkflow.has(tenant.id)
      );
    }
  });

  // Create onboarding workflow mutation
  const createWorkflowMutation = useMutation({
    mutationFn: async (tenantId: string) => {
      // Validate tenantId
      if (!tenantId || tenantId.trim() === '') {
        throw new Error('Invalid tenant ID provided');
      }

      console.log('Starting onboarding workflow for tenant:', tenantId);
      
      // Same step catalogue as the wizard (onboarding_step_templates), so every step
      // created here has a screen.
      const { data, error } = await supabase.functions.invoke('start-onboarding-workflow', {
        body: { tenantId, forceNew: false },
      });
      
      if (error) throw new Error(await functionErrorReason(error));
      if (data?.success === false) throw new Error(data?.error || 'Failed to start workflow');
      
      console.log('Workflow creation result:', data);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding-workflows'] });
      queryClient.invalidateQueries({ queryKey: ['available-tenants'] });
      showSuccess('Onboarding workflow started successfully');
      setSelectedTenant('');
      setShowCreateDialog(false);
    },
    onError: (error: any) => {
      console.error('Error starting workflow:', error);
      showError('Failed to start workflow', {
        description: error.message || 'Please try again later or contact support if the problem persists.'
      });
    }
  });

  // Restart workflow mutation
  const restartWorkflowMutation = useMutation({
    mutationFn: async (tenantId: string) => {
      // Validate tenantId
      if (!tenantId || tenantId.trim() === '') {
        throw new Error('Invalid tenant ID provided');
      }

      console.log('Restarting onboarding workflow for tenant:', tenantId);
      
      // The open workflow is kept as 'cancelled' and a new one is built from the
      // step templates (the wizard's own catalogue).
      const { data, error } = await supabase.functions.invoke('start-onboarding-workflow', {
        body: { tenantId, forceNew: true },
      });
      
      if (error) throw new Error(await functionErrorReason(error));
      if (data?.success === false) throw new Error(data?.error || 'Failed to restart workflow');
      
      console.log('Workflow restart result:', data);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding-workflows'] });
      queryClient.invalidateQueries({ queryKey: ['onboarding-steps'] });
      queryClient.invalidateQueries({ queryKey: ['available-tenants'] });
      showSuccess('New onboarding workflow started');
      setSelectedWorkflow(null);
    },
    onError: (error: any) => {
      console.error('Error restarting workflow:', error);
      showError('Failed to restart workflow', {
        description: error.message || 'Please try again later or contact support if the problem persists.'
      });
    }
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-success text-success-foreground';
      case 'in_progress': return 'bg-info text-info-foreground';
      case 'failed': return 'bg-destructive text-destructive-foreground';
      case 'skipped': return 'bg-warning text-warning-foreground';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4" />;
      case 'in_progress': return <Clock className="w-4 h-4" />;
      case 'failed': return <AlertCircle className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  // current_step is "completed steps + 1" (set by the database trigger), so steps done is one less.
  const stepsDone = (workflow: OnboardingWorkflow) =>
    workflow.status === 'completed'
      ? workflow.total_steps
      : Math.max(0, Math.min((workflow.current_step || 1) - 1, workflow.total_steps));

  const calculateProgress = (workflow: OnboardingWorkflow) => {
    if (!workflow.total_steps) return 0;
    return Math.round((stepsDone(workflow) / workflow.total_steps) * 100);
  };

  // Only an open workflow of a tenant that is not onboarded yet can be worked on.
  const canWorkOn = (workflow: OnboardingWorkflow) =>
    isOpenWorkflow(workflow) && workflow.tenants?.onboarding_completed !== true;

  const openWorkflows = workflows.filter(isOpenWorkflow);
  const cancelledWorkflows = workflows.filter(w => w.status === 'cancelled');
  const completedWorkflows = workflows.filter(w => w.status === 'completed');

  // Opens the wizard of this workflow on the chosen step.
  const handleOpenStep = (workflow: OnboardingWorkflow, stepNumber: number) => {
    setSelectedWorkflow(null);
    setWizardTenantId(workflow.tenant_id);
    setWizardWorkflowId(workflow.id);
    setWizardStepNumber(stepNumber);
    setShowWizard(true);
  };

  const handleRefreshTenants = () => {
    refetchTenants();
    showSuccess('Tenant list refreshed');
  };

  // Opens the wizard on this exact workflow (before, the first workflow of the tenant was
  // taken, which could be a cancelled or completed one).
  const handleOpenWorkflow = (tenantId: string, workflowId: string) => {
    if (!tenantId || !workflowId) {
      showError('Invalid Tenant ID', {
        description: 'Cannot start onboarding without a valid tenant ID'
      });
      return;
    }
    setWizardTenantId(tenantId);
    setWizardWorkflowId(workflowId);
    setWizardStepNumber(undefined);
    setShowWizard(true);
  };

  const handleCreateAndStartOnboarding = async () => {
    if (!selectedTenant) return;
    
    try {
      const result = await createWorkflowMutation.mutateAsync(selectedTenant);
      if (result?.workflow_id) {
        setShowCreateDialog(false);
        setSelectedTenant('');
        // Start the wizard immediately on the workflow just created
        handleOpenWorkflow(selectedTenant, result.workflow_id);
      }
    } catch (error) {
      console.error('Error creating workflow:', error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Tenant Onboarding</h1>
          <p className="text-muted-foreground">Manage tenant onboarding workflows with our world-class wizard</p>
        </div>
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger asChild>
            <Button>
              <Wand2 className="w-4 h-4 mr-2" />
              Start Smart Onboarding
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Start Enhanced Onboarding</DialogTitle>
              <DialogDescription>Select a tenant to begin the comprehensive onboarding experience</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Select Tenant</label>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleRefreshTenants}
                  disabled={tenantsLoading}
                >
                  <RefreshCw className={`w-4 h-4 ${tenantsLoading ? 'animate-spin' : ''}`} />
                </Button>
              </div>
              {tenantsLoading ? (
                <div className="text-center py-4">Loading tenants...</div>
              ) : availableTenants.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>{t('tenantOnboarding.page.noTenantsToStart')}</p>
                  <p className="text-sm mt-2">{t('tenantOnboarding.page.noTenantsToStartHint')}</p>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleRefreshTenants}
                    className="mt-2"
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Refresh List
                  </Button>
                </div>
              ) : (
                <>
                  <select
                    className="w-full mt-1 p-2 border rounded-md"
                    value={selectedTenant}
                    onChange={(e) => setSelectedTenant(e.target.value)}
                  >
                    <option value="">Choose a tenant...</option>
                    {availableTenants.map((tenant) => (
                      <option key={tenant.id} value={tenant.id}>
                        {tenant.name} ({tenant.subscription_plan}) - {tenant.status}
                      </option>
                    ))}
                  </select>
                  <div className="bg-muted p-3 rounded-lg">
                    <h4 className="font-medium text-sm">Enhanced Onboarding Features:</h4>
                    <ul className="text-xs text-muted-foreground mt-1 space-y-1">
                      <li>• Interactive step-by-step wizard</li>
                      <li>• Real-time validation and verification</li>
                      <li>• Smart automation and integrations</li>
                      <li>• Professional branding setup</li>
                      <li>• Complete team and billing configuration</li>
                    </ul>
                  </div>
                  <Button
                    onClick={handleCreateAndStartOnboarding}
                    disabled={!selectedTenant || createWorkflowMutation.isPending}
                    className="w-full"
                  >
                    {createWorkflowMutation.isPending ? 'Starting...' : 'Start Enhanced Onboarding'}
                  </Button>
                </>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Use Consolidated Onboarding Wizard */}
      <ConsolidatedTenantOnboardingWizard
        isOpen={showWizard}
        onClose={() => {
          setShowWizard(false);
          setWizardTenantId('');
          setWizardWorkflowId('');
          setWizardStepNumber(undefined);
          // Refresh data after wizard closes
          refetchWorkflows();
        }}
        tenantId={wizardTenantId}
        workflowId={wizardWorkflowId}
        initialStepNumber={wizardStepNumber}
      />

      <Tabs defaultValue="active" className="space-y-4">
        <TabsList>
          <TabsTrigger value="active">{t('tenantOnboarding.page.tabActive', { count: openWorkflows.length })}</TabsTrigger>
          <TabsTrigger value="completed">{t('tenantOnboarding.page.tabCompleted', { count: completedWorkflows.length })}</TabsTrigger>
          <TabsTrigger value="cancelled">{t('tenantOnboarding.page.tabCancelled', { count: cancelledWorkflows.length })}</TabsTrigger>
          <TabsTrigger value="overview">Overview</TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="space-y-4">
          {workflowsLoading ? (
            <div className="text-center py-8">Loading workflows...</div>
          ) : (
            <div className="grid gap-4">
              {openWorkflows.length === 0 ? (
                <Card>
                  <CardContent className="text-center py-8">
                    <Wand2 className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                    <p className="text-muted-foreground mb-4">No active workflows found</p>
                    <Button 
                      variant="outline" 
                      onClick={() => setShowCreateDialog(true)}
                      className="mr-2"
                    >
                      <Wand2 className="w-4 h-4 mr-2" />
                      Start Enhanced Onboarding
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                openWorkflows.map((workflow) => (
                  <Card key={workflow.id} className="hover:shadow-md transition-shadow">
                    <CardHeader>
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="flex items-center gap-2">
                            {workflow.tenants?.name || 'Unknown Tenant'}
                            <Badge variant="secondary" className="text-xs">
                              Enhanced
                            </Badge>
                          </CardTitle>
                          <CardDescription>
                            Started {new Date(workflow.started_at).toLocaleDateString()} • 
                            {workflow.tenants?.type} • {workflow.tenants?.subscription_plan}
                          </CardDescription>
                        </div>
                        <Badge className={getStatusColor(workflow.status)}>
                          {t(`tenantOnboarding.status.${workflow.status}`, { defaultValue: workflow.status })}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span>Progress</span>
                            <span>{t('tenantOnboarding.stepsDone', { done: stepsDone(workflow), total: workflow.total_steps })}</span>
                          </div>
                          <Progress value={calculateProgress(workflow)} className="h-2" />
                        </div>
                        
                        {!canWorkOn(workflow) && (
                          <p className="text-sm text-muted-foreground">{t('tenantOnboarding.page.alreadyOnboarded')}</p>
                        )}
                        <div className="flex gap-2">
                          {canWorkOn(workflow) && (
                            <Button
                              size="sm"
                              onClick={() => handleOpenWorkflow(workflow.tenant_id, workflow.id)}
                            >
                              <Wand2 className="w-4 h-4 mr-2" />
                              Open Wizard
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedWorkflow(workflow)}
                          >
                            View Details
                          </Button>
                          {canWorkOn(workflow) && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => restartWorkflowMutation.mutate(workflow.tenant_id)}
                              disabled={restartWorkflowMutation.isPending}
                            >
                              <RotateCcw className="w-4 h-4 mr-2" />
                              Restart
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="completed" className="space-y-4">
          <div className="grid gap-4">
            {completedWorkflows.map((workflow) => (
              <Card key={workflow.id}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle>{workflow.tenants?.name || 'Unknown Tenant'}</CardTitle>
                      <CardDescription>
                        Completed {workflow.completed_at ? new Date(workflow.completed_at).toLocaleDateString() : 'N/A'}
                      </CardDescription>
                    </div>
                    <Badge className={getStatusColor('completed')}>{t('tenantOnboarding.status.completed')}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex items-center justify-between gap-2">
                  <div className="text-sm text-muted-foreground">
                    Duration: {workflow.completed_at && workflow.started_at ? 
                      Math.ceil((new Date(workflow.completed_at).getTime() - new Date(workflow.started_at).getTime()) / (1000 * 60 * 60 * 24)) + ' days' : 'N/A'}
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setSelectedWorkflow(workflow)}>
                    View Details
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Workflows replaced by Restart: kept as history, view only. */}
        <TabsContent value="cancelled" className="space-y-4">
          <p className="text-sm text-muted-foreground">{t('tenantOnboarding.page.cancelledHint')}</p>
          <div className="grid gap-4">
            {cancelledWorkflows.map((workflow) => (
              <Card key={workflow.id}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle>{workflow.tenants?.name || 'Unknown Tenant'}</CardTitle>
                      <CardDescription>
                        {t('tenantOnboarding.page.startedOn', { date: new Date(workflow.started_at).toLocaleDateString() })}
                      </CardDescription>
                    </div>
                    <Badge className={getStatusColor('cancelled')}>{t('tenantOnboarding.status.cancelled')}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex justify-end">
                  <Button size="sm" variant="outline" onClick={() => setSelectedWorkflow(workflow)}>
                    View Details
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Active Workflows</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{openWorkflows.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Completed This Month</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {workflows.filter(w => 
                    w.status === 'completed' && 
                    w.completed_at && 
                    new Date(w.completed_at).getMonth() === new Date().getMonth()
                  ).length}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Average Duration</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {(() => {
                    const completedWorkflows = workflows.filter(w => w.completed_at && w.started_at);
                    if (completedWorkflows.length === 0) return 'N/A';
                    
                    const totalDays = completedWorkflows.reduce((acc, w) => {
                      const days = Math.ceil((new Date(w.completed_at!).getTime() - new Date(w.started_at).getTime()) / (1000 * 60 * 60 * 24));
                      return acc + days;
                    }, 0);
                    
                    return Math.round(totalDays / completedWorkflows.length) + ' days';
                  })()}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Workflow Details Dialog */}
      {selectedWorkflow && (
        <Dialog open={!!selectedWorkflow} onOpenChange={() => setSelectedWorkflow(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <DialogTitle>{selectedWorkflow.tenants?.name || 'Unknown Tenant'} - Onboarding Progress</DialogTitle>
                  <DialogDescription>Track and manage onboarding steps</DialogDescription>
                </div>
                {canWorkOn(selectedWorkflow) && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => restartWorkflowMutation.mutate(selectedWorkflow.tenant_id)}
                  disabled={restartWorkflowMutation.isPending}
                >
                  <RotateCcw className="w-4 h-4 mr-2" />
                  {restartWorkflowMutation.isPending ? 'Restarting...' : 'Restart'}
                </Button>
                )}
              </div>
            </DialogHeader>
            <div className="space-y-4">
              <div className="bg-muted p-4 rounded-lg">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-medium">Overall Progress</span>
                  <span className="text-sm text-muted-foreground">
                    {t('tenantOnboarding.stepsDone', { done: stepsDone(selectedWorkflow), total: selectedWorkflow.total_steps })}
                  </span>
                </div>
                <Progress value={calculateProgress(selectedWorkflow)} className="h-2" />
              </div>
              
              {stepsLoading ? (
                <div className="text-center py-4">Loading steps...</div>
              ) : (
                <div className="space-y-3">
                  {steps.map((step) => (
                    <div key={step.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className={`p-1 rounded-full ${getStatusColor(step.step_status)}`}>
                          {getStatusIcon(step.step_status)}
                        </div>
                        <div>
                          <h4 className="font-medium">
                            {t(`tenantOnboarding.steps.${step.step_name}`, { defaultValue: step.step_name.replace(/_/g, ' ') })}
                          </h4>
                          <p className="text-sm text-muted-foreground">
                            {step.step_data?.description || 'No description available'}
                          </p>
                          {step.step_data?.estimated_time && (
                            <p className="text-xs text-muted-foreground">
                              Estimated time: {step.step_data.estimated_time} minutes
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={getStatusColor(step.step_status)}>
                          {t(`tenantOnboarding.status.${step.step_status}`, { defaultValue: step.step_status })}
                        </Badge>
                        {/* A step is completed only by saving its form in the wizard. The old
                            Start / Complete buttons marked steps done without saving anything. */}
                        {canWorkOn(selectedWorkflow) && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenStep(selectedWorkflow, step.step_number)}
                          >
                            {t('tenantOnboarding.openStep')}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
