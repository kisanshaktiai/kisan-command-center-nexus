import React from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldAlert } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePlatformAccess } from '@/hooks/usePlatformAccess';
import type { PlatformModule } from '@/lib/access/platformModules';

interface ModuleGuardProps {
  module: PlatformModule;
  children: React.ReactNode;
}

/**
 * Renders a page only when the signed-in admin's role includes its module.
 * While access is still loading nothing of the page is rendered, so no data is
 * requested for a page the admin may not open.
 */
export const ModuleGuard: React.FC<ModuleGuardProps> = ({ module, children }) => {
  const { t } = useTranslation('admin');
  const { can, isLoading } = usePlatformAccess();

  if (isLoading) {
    return <div className="text-sm text-muted-foreground">{t('access.checking')}</div>;
  }

  if (!can(module)) {
    return (
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-destructive" />
            {t('access.deniedTitle')}
          </CardTitle>
          <CardDescription>{t('access.deniedDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {t('access.deniedModule', { module: t(`access.modules.${module}`) })}
        </CardContent>
      </Card>
    );
  }

  return <>{children}</>;
};
