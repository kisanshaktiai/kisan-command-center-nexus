
import React, { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { SuperAdminAuth } from '@/components/super-admin/SuperAdminAuth';
import { SuperAdminHeader } from '@/components/super-admin/SuperAdminHeader';
import { SuperAdminSidebar } from '@/components/super-admin/SuperAdminSidebar';
import Overview from './super-admin/Overview';
import TenantManagement from './super-admin/TenantManagement';
import LeadManagement from './super-admin/LeadManagement';
import TenantOnboarding from './super-admin/TenantOnboarding';
import AdminUserManagement from './super-admin/AdminUserManagement';
import BillingManagement from './super-admin/BillingManagement';
import SubscriptionManagement from './super-admin/SubscriptionManagement';
import TenantPlanFeatures from './super-admin/TenantPlanFeatures';
import ActivationCodes from './super-admin/ActivationCodes';
import PlatformMonitoring from './super-admin/PlatformMonitoring';
import FeatureFlags from './super-admin/FeatureFlags';
import WhiteLabelConfig from './super-admin/WhiteLabelConfig';
import WhiteLabelDataFix from './super-admin/WhiteLabelDataFix';
import MasterThemes from './super-admin/MasterThemes';
import TenantThemes from './super-admin/TenantThemes';
import MasterCompanies from './super-admin/MasterCompanies';
import MasterProducts from './super-admin/MasterProducts';
import ProductCategories from './super-admin/ProductCategories';
import NdviDataStatus from './super-admin/NdviDataStatus';
import AiCostDashboard from './super-admin/AiCostDashboard';
import AiFeatureRouting from './super-admin/AiFeatureRouting';
import AiModels from './super-admin/AiModels';
import AiChangeHistory from './super-admin/AiChangeHistory';
import AiApiKeys from './super-admin/AiApiKeys';
import BackupStatus from './super-admin/BackupStatus';
import GovernanceReports from './super-admin/GovernanceReports';
import RulesConsole from './super-admin/RulesConsole';
import RuleReview from './super-admin/RuleReview';
import HypothesisConsole from './super-admin/HypothesisConsole';
import ObservationConsole from './super-admin/ObservationConsole';
import SafetyConsole from './super-admin/SafetyConsole';
import SimulationSandbox from './super-admin/SimulationSandbox';
import ApprovalQueue from './super-admin/ApprovalQueue';
import AIRuleBuilder from './super-admin/AIRuleBuilder';
import AIPromptTemplates from './super-admin/AIPromptTemplates';
import NarrationValidation from './super-admin/NarrationValidation';
import HardeningConsole from './super-admin/HardeningConsole';
import KnowledgeSources from './super-admin/KnowledgeSources';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { ModuleGuard } from '@/components/super-admin/ModuleGuard';
import { moduleForRoute } from '@/lib/access/platformModules';

const SuperAdmin = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const { user, isLoading } = useAuth();

  // Get current admin user data
  const { data: adminUser, isLoading: isAdminLoading } = useQuery({
    // The user id is part of the key so a previous admin's row is never reused.
    queryKey: ['current-admin-user', user?.id ?? null],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('No user found');

      // Revoked (inactive) admins must not reach the portal.
      const { data: adminData, error } = await supabase
        .from('admin_users')
        .select('*')
        .eq('id', user.id)
        .eq('is_active', true)
        .single();

      if (error) throw error;
      return adminData;
    },
    enabled: !!user,
  });

  // Show loading state
  if (isLoading || isAdminLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div>Loading...</div>
      </div>
    );
  }

  // Show auth form if not authenticated or no admin user
  if (!user || !adminUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 to-secondary/5 p-4">
        <SuperAdminAuth />
      </div>
    );
  }

  // Each page is rendered only when the admin's role includes the page's module.
  const guard = (path: string, element: React.ReactElement) => (
    <ModuleGuard module={moduleForRoute(path)}>{element}</ModuleGuard>
  );

  // Show admin dashboard when authenticated
  return (
    <div className="min-h-screen bg-gray-50 flex">
      <SuperAdminSidebar 
        isOpen={sidebarOpen}
        setIsOpen={setSidebarOpen}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />
      
      <div className={`flex-1 flex flex-col transition-all duration-300 ease-in-out ${
        sidebarOpen ? 'lg:ml-72' : 'lg:ml-16'
      }`}>
        <SuperAdminHeader 
          setSidebarOpen={setSidebarOpen}
          adminUser={adminUser}
          sidebarOpen={sidebarOpen}
        />
        
        <main className="flex-1 p-8">
          <Routes>
            <Route path="/" element={<Navigate to="/super-admin/overview" replace />} />
            <Route path="/overview" element={guard("/overview", <Overview />)} />
            <Route path="/tenant-management" element={guard("/tenant-management", <TenantManagement />)} />
            <Route path="/lead-management" element={guard("/lead-management", <LeadManagement />)} />
            <Route path="/tenant-onboarding" element={guard("/tenant-onboarding", <TenantOnboarding />)} />
            <Route path="/admin-user-management" element={guard("/admin-user-management", <AdminUserManagement />)} />
            <Route path="/billing-management" element={guard("/billing-management", <BillingManagement />)} />
            <Route path="/subscription-management" element={guard("/subscription-management", <SubscriptionManagement />)} />
            <Route path="/plan-features" element={guard("/plan-features", <TenantPlanFeatures />)} />
            <Route path="/activation-codes" element={guard("/activation-codes", <ActivationCodes />)} />
            <Route path="/platform-monitoring" element={guard("/platform-monitoring", <PlatformMonitoring />)} />
            <Route path="/feature-flags" element={guard("/feature-flags", <FeatureFlags />)} />
            <Route path="/white-label-config" element={guard("/white-label-config", <WhiteLabelConfig />)} />
            <Route path="/white-label-data-fix" element={guard("/white-label-data-fix", <WhiteLabelDataFix />)} />
            <Route path="/master-themes" element={guard("/master-themes", <MasterThemes />)} />
            <Route path="/tenant-themes" element={guard("/tenant-themes", <TenantThemes />)} />
            <Route path="/master-companies" element={guard("/master-companies", <MasterCompanies />)} />
            <Route path="/master-products" element={guard("/master-products", <MasterProducts />)} />
            <Route path="/product-categories" element={guard("/product-categories", <ProductCategories />)} />
            <Route path="/ndvi-data-status" element={guard("/ndvi-data-status", <NdviDataStatus />)} />
            <Route path="/ai-costs" element={guard("/ai-costs", <AiCostDashboard />)} />
            <Route path="/ai-control/routing" element={guard("/ai-control/routing", <AiFeatureRouting />)} />
            <Route path="/ai-control/models" element={guard("/ai-control/models", <AiModels />)} />
            <Route path="/ai-control/history" element={guard("/ai-control/history", <AiChangeHistory />)} />
            <Route path="/ai-control/keys" element={guard("/ai-control/keys", <AiApiKeys />)} />
            <Route path="/backups" element={guard("/backups", <BackupStatus />)} />
            <Route path="/governance/reports" element={guard("/governance/reports", <GovernanceReports />)} />
            <Route path="/governance/rules" element={guard("/governance/rules", <RulesConsole />)} />
            <Route path="/governance/review/:ruleUuid" element={guard("/governance/review/:ruleUuid", <RuleReview />)} />
            <Route path="/governance/hypotheses" element={guard("/governance/hypotheses", <HypothesisConsole />)} />
            <Route path="/governance/observations" element={guard("/governance/observations", <ObservationConsole />)} />
            <Route path="/governance/safety" element={guard("/governance/safety", <SafetyConsole />)} />
            <Route path="/governance/simulate" element={guard("/governance/simulate", <SimulationSandbox />)} />
            <Route path="/governance/queue" element={guard("/governance/queue", <ApprovalQueue />)} />
            <Route path="/governance/rules/new" element={guard("/governance/rules/new", <AIRuleBuilder />)} />
            <Route path="/governance/prompts" element={guard("/governance/prompts", <AIPromptTemplates />)} />
            <Route path="/governance/narration" element={guard("/governance/narration", <NarrationValidation />)} />
            <Route path="/governance/hardening" element={guard("/governance/hardening", <HardeningConsole />)} />
            <Route path="/governance/knowledge" element={guard("/governance/knowledge", <KnowledgeSources />)} />
          </Routes>
        </main>
      </div>
    </div>
  );
};

export default SuperAdmin;
