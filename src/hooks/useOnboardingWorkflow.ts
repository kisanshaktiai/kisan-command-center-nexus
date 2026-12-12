
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useNotifications } from '@/hooks/useNotifications';

interface OnboardingWorkflow {
  id: string;
  tenant_id: string;
  status: string;
  current_step: number;
  total_steps: number;
}

interface OnboardingStep {
  id: string;
  workflow_id: string;
  step_number: number;
  step_name: string;
  step_status: 'pending' | 'in_progress' | 'completed' | 'skipped' | 'failed';
  step_data: any;
}

// An edge function answers a refusal with a JSON body ({ error, code }); this returns its
// reason instead of the bare "non-2xx status code" message.
export const functionErrorReason = async (error: any): Promise<string> => {
  let reason: unknown = error?.message;
  try {
    const body = await error?.context?.json?.();
    reason = body?.error?.message || body?.error || body?.message || reason;
  } catch {
    // body was not JSON: keep the transport message
  }
  return typeof reason === 'string' && reason ? reason : String(error?.message || error);
};

interface UseOnboardingWorkflowOptions {
  tenantId: string;
  workflowId?: string;
  autoCreate?: boolean;
}

export const useOnboardingWorkflow = ({
  tenantId,
  workflowId,
  autoCreate = true
}: UseOnboardingWorkflowOptions) => {
  const [workflow, setWorkflow] = useState<OnboardingWorkflow | null>(null);
  const [steps, setSteps] = useState<OnboardingStep[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { showError } = useNotifications();

  const createWorkflow = useCallback(async (): Promise<OnboardingWorkflow | null> => {
    try {
      const { data, error } = await supabase.functions.invoke('start-onboarding-workflow', {
        body: { tenantId, forceNew: false }
      });

      if (error) {
        throw new Error(await functionErrorReason(error));
      }

      if (data?.success) {
        const newWorkflow = {
          id: data.workflow_id,
          tenant_id: tenantId,
          status: data.status,
          current_step: data.current_step,
          total_steps: data.total_steps
        };
        
        setWorkflow(newWorkflow);
        return newWorkflow;
      } else {
        throw new Error(data?.error || 'Failed to create workflow');
      }
    } catch (error: any) {
      console.error('❌ Error creating workflow:', error);
      setError(error.message);
      throw error;
    }
  }, [tenantId]);

  const loadWorkflow = useCallback(async (workflowId: string): Promise<OnboardingWorkflow | null> => {
    try {
      const { data, error } = await supabase
        .from('onboarding_workflows')
        .select('id, tenant_id, status, current_step, total_steps')
        .eq('id', workflowId)
        .single();

      if (error) {
        throw error;
      }

      setWorkflow(data);
      return data;
    } catch (error: any) {
      console.error('❌ Error loading workflow:', error);
      throw error;
    }
  }, []);

  const loadSteps = useCallback(async (workflowId: string): Promise<OnboardingStep[]> => {
    try {
      const { data, error } = await supabase
        .from('onboarding_steps')
        .select('*')
        .eq('workflow_id', workflowId)
        .order('step_number');

      if (error) {
        throw error;
      }

      // An empty list is stored too, so steps of a previously opened tenant never stay on screen.
      setSteps(data || []);
      return data || [];
    } catch (error: any) {
      console.error('❌ Error loading steps:', error);
      throw error;
    }
  }, []);

  const initialize = useCallback(async () => {
    if (!tenantId) {
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      // Nothing of a previously opened tenant may stay on screen while this one loads.
      setWorkflow(null);
      setSteps([]);

      let workflowResult: OnboardingWorkflow | null = null;

      if (workflowId) {
        workflowResult = await loadWorkflow(workflowId);
      } else if (autoCreate) {
        workflowResult = await createWorkflow();
      }

      if (workflowResult) {
        await loadSteps(workflowResult.id);
      }

    } catch (error: any) {
      console.error('❌ Initialization failed:', error);
      setError(error.message || 'Failed to initialize workflow');
    } finally {
      setIsLoading(false);
    }
  }, [tenantId, workflowId, autoCreate, loadWorkflow, createWorkflow, loadSteps]);

  const retryInitialization = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    await initialize();
  }, [initialize]);

  const updateStepStatus = useCallback(async (
    stepNumber: number,
    status: 'pending' | 'in_progress' | 'completed' | 'skipped' | 'failed',
    stepData: any = {}
  ) => {
    if (!workflow?.id) {
      throw new Error('No workflow available');
    }

    try {
      const stepToUpdate = steps.find(s => s.step_number === stepNumber);
      if (!stepToUpdate) {
        throw new Error(`Step ${stepNumber} not found`);
      }

      const { data, error } = await supabase.functions.invoke('fix-advance-step', {
        body: {
          stepId: stepToUpdate.id,
          newStatus: status,
          stepData
        }
      });

      if (error) {
        throw new Error(await functionErrorReason(error));
      }

      if (!data?.success) {
        throw new Error(data?.error || 'Failed to update step');
      }

      // Keep exactly what the database now holds for this step.
      const saved = data.step as OnboardingStep | undefined;
      setSteps(currentSteps => 
        currentSteps.map(step => 
          step.step_number === stepNumber 
            ? (saved && saved.id === step.id
                ? saved
                : { ...step, step_status: status, step_data: { ...step.step_data, ...stepData } })
            : step
        )
      );
    } catch (error: any) {
      console.error('❌ Error updating step:', error);
      showError(error?.message || 'Failed to update step status');
      throw error;
    }
  }, [workflow?.id, steps, showError]);

  useEffect(() => {
    if (tenantId) {
      initialize();
    } else {
      setIsLoading(false);
    }
  }, [tenantId, workflowId]);

  return {
    workflow,
    steps,
    isLoading,
    error,
    updateStepStatus,
    retryInitialization
  };
};
