import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Cpu, HardDrive, MemoryStick, Server } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { useRealTimeSystemMetrics } from '@/hooks/useRealTimeSystemMetrics';

interface ResourceIndicatorProps {
  label: string;
  value: number | null;
  noDataLabel: string;
  icon: React.FC<{ className?: string }>;
  color: 'green' | 'yellow' | 'red';
}

const ResourceIndicator: React.FC<ResourceIndicatorProps> = ({ label, value, icon: Icon, color, noDataLabel }) => {
  const colorClasses = {
    green: 'text-emerald-500 bg-emerald-500',
    yellow: 'text-amber-500 bg-amber-500',
    red: 'text-red-500 bg-red-500'
  };

  const getColor = (val: number) => {
    if (val < 60) return 'green';
    if (val < 80) return 'yellow';
    return 'red';
  };

  // No stored value: show that plainly instead of a number.
  if (value === null || !Number.isFinite(Number(value))) {
    return (
      <div className="flex items-center gap-3 py-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0 shrink">
          <Icon className="w-4 h-4 shrink-0 text-muted-foreground" />
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">{label}</span>
        </div>
        <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
          <span className="text-sm text-muted-foreground shrink-0">{noDataLabel}</span>
        </div>
      </div>
    );
  }

  const actualColor = getColor(value);

  const pct = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));

  return (
    <div className="flex items-center gap-3 py-2 min-w-0">
      <div className="flex items-center gap-2 min-w-0 shrink">
        <Icon className={cn("w-4 h-4 shrink-0", colorClasses[actualColor].split(' ')[0])} />
        <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">{label}</span>
      </div>
      <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
        <div className="h-2 flex-1 min-w-[3rem] max-w-[8rem] bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
          <div 
            className={cn("h-full transition-all duration-500", colorClasses[actualColor].split(' ')[1])}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className={cn("text-sm font-semibold w-11 text-right tabular-nums shrink-0", colorClasses[actualColor].split(' ')[0])}>
          {pct}%
        </span>
      </div>
    </div>
  );
};

export const SystemResourcesPanel: React.FC = () => {
  const { t } = useTranslation('admin');
  const { 
    currentCpuUsage, 
    currentMemoryUsage, 
    currentDiskUsage,
    currentStorageUsed,
    currentStorageTotal
  } = useRealTimeSystemMetrics();

  const noDataLabel = t('systemResources.noData');

  const storagePercentage =
    currentStorageUsed !== null && currentStorageTotal !== null && currentStorageTotal > 0
      ? Math.round((currentStorageUsed / currentStorageTotal) * 100)
      : null;

  // Overall figure is the average of the metrics that actually have a stored value.
  const availableValues = [currentCpuUsage, currentMemoryUsage, currentDiskUsage, storagePercentage]
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const hasAnyValue = availableValues.length > 0;
  const avgUsage = hasAnyValue
    ? availableValues.reduce((sum, v) => sum + v, 0) / availableValues.length
    : 0;
  const healthStatus = !hasAnyValue
    ? noDataLabel
    : avgUsage < 60 ? t('systemResources.excellent') : avgUsage < 80 ? t('systemResources.good') : t('systemResources.critical');
  const healthColor = !hasAnyValue
    ? 'text-muted-foreground'
    : avgUsage < 60 ? 'text-emerald-500' : avgUsage < 80 ? 'text-amber-500' : 'text-red-500';

  return (
    <Card className={cn(
      "border-0 shadow-xl",
      "bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl",
      "hover:shadow-2xl transition-all duration-300"
    )}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <CardTitle className="text-lg font-semibold flex items-center gap-2 min-w-0">
            <Server className="w-5 h-5 shrink-0 text-slate-600 dark:text-slate-400" />
            <span className="truncate">{t('systemResources.title')}</span>
          </CardTitle>
          <span className={cn("text-sm font-semibold shrink-0", healthColor)}>
            {healthStatus}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <ResourceIndicator
          label={t('systemResources.cpu')}
          noDataLabel={noDataLabel}
          value={currentCpuUsage}
          icon={Cpu}
          color="green"
        />
        <ResourceIndicator
          label={t('systemResources.memory')}
          noDataLabel={noDataLabel}
          value={currentMemoryUsage}
          icon={MemoryStick}
          color="yellow"
        />
        <ResourceIndicator
          label={t('systemResources.disk')}
          noDataLabel={noDataLabel}
          value={currentDiskUsage}
          icon={HardDrive}
          color="green"
        />
        <ResourceIndicator
          label={t('systemResources.storage')}
          noDataLabel={noDataLabel}
          value={storagePercentage}
          icon={Server}
          color="green"
        />
        
        {/* Visual Health Indicator */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-center">
            <div className="relative w-24 h-24">
              <svg className="w-24 h-24 transform -rotate-90">
                <circle
                  cx="48"
                  cy="48"
                  r="36"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="none"
                  className="text-slate-200 dark:text-slate-700"
                />
                <circle
                  cx="48"
                  cy="48"
                  r="36"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="none"
                  strokeDasharray={`${hasAnyValue ? (100 - avgUsage) * 2.26 : 0} 226`}
                  className={cn(
                    "transition-all duration-1000",
                    avgUsage < 60 ? "text-emerald-500" : 
                    avgUsage < 80 ? "text-amber-500" : "text-red-500"
                  )}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-bold text-slate-700 dark:text-slate-300">
                  {hasAnyValue ? `${Math.round(100 - avgUsage)}%` : '—'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};