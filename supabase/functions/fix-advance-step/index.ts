
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireSuperAdmin, withCors } from "../_shared/requireSuperAdmin.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface AdvanceStepRequest {
  stepId: string;
  newStatus: 'pending' | 'in_progress' | 'completed' | 'skipped' | 'failed';
  stepData?: any;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Server-side authorization: only active super_admins (or trusted service-role callers).
  try { await requireSuperAdmin(req); } catch (e) {
    if (e instanceof Response) return withCors(e, corsHeaders);
    throw e;
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { stepId, newStatus, stepData = {} }: AdvanceStepRequest = await req.json();

    console.log('Advancing step:', { stepId, newStatus });

    // Validate inputs
    if (!stepId || !newStatus) {
      throw new Error('Step ID and new status are required');
    }

    const validStatuses = ['pending', 'in_progress', 'completed', 'skipped', 'failed'];
    if (!validStatuses.includes(newStatus)) {
      throw new Error(`Invalid status: ${newStatus}`);
    }

    // Get the current step
    const { data: currentStep, error: stepError } = await supabase
      .from('onboarding_steps')
      .select('*')
      .eq('id', stepId)
      .single();

    if (stepError || !currentStep) {
      console.error('Step not found:', stepError);
      throw new Error('Onboarding step not found');
    }

    // A cancelled workflow (replaced by Restart) or a completed one (tenant activated) is
    // closed: its steps are history and saving them would change the tenant again.
    const { data: workflow, error: workflowError } = await supabase
      .from('onboarding_workflows')
      .select('status')
      .eq('id', currentStep.workflow_id)
      .single();

    if (workflowError || !workflow) {
      console.error('Workflow not found:', workflowError);
      throw new Error('Onboarding workflow not found');
    }

    if (workflow.status === 'cancelled' || workflow.status === 'completed') {
      // Nothing to change: e.g. the Go Live step, which activate_tenant already completed.
      if (workflow.status === 'completed' && currentStep.step_status === newStatus) {
        return new Response(
          JSON.stringify({ success: true, step: currentStep, unchanged: true }),
          { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
        );
      }
      return new Response(
        JSON.stringify({
          success: false,
          code: 'WORKFLOW_CLOSED',
          error: workflow.status === 'cancelled'
            ? 'This onboarding was replaced by a restart; its steps cannot be changed.'
            : 'This onboarding is completed; its steps cannot be changed.'
        }),
        { status: 409, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    // Update the step
    const { data: updatedStep, error: updateError } = await supabase
      .from('onboarding_steps')
      .update({
        step_status: newStatus,
        step_data: { ...currentStep.step_data, ...stepData },
        // When the step was completed. Kept as it is when a completed step is saved again.
        completed_at: newStatus === 'completed'
          ? (currentStep.completed_at || new Date().toISOString())
          : null,
        updated_at: new Date().toISOString()
      })
      .eq('id', stepId)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating step:', updateError);
      throw new Error(`Failed to update step: ${updateError.message}`);
    }

    // The workflow's current step, status and completion time are set by the database
    // trigger trg_update_workflow_progress on onboarding_steps. This function used to write
    // current_step a second time (step number + 1), which pushed it past the last step.

    console.log('Step updated successfully:', updatedStep.id);

    return new Response(
      JSON.stringify({
        success: true,
        step: updatedStep
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      }
    );

  } catch (error: any) {
    console.error('Error in advance-step function:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message 
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      }
    );
  }
};

serve(handler);
