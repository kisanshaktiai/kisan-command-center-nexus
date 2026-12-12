import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useState, useEffect } from 'react';

interface SystemMetrics {
  id: string;
  cpu_usage: number | null;
  memory_usage: number | null;
  disk_usage: number | null;
  health_score: number | null;
  timestamp: string;
  created_at: string;
}

interface ResourceMetrics {
  id: string;
  storage_used_gb: number | null;
  storage_total_gb: number | null;
  database_connections: number | null;
  active_users: number | null;
  timestamp: string;
  created_at: string;
}

// Rows of system_health_metrics are one metric per row (metric_name + value).
// The latest value of each metric is taken from the stored rows only. Nothing is
// generated in the browser: when a metric has no stored row its value is null and
// the screen shows "no data".
interface HealthMetricRow {
  id: string;
  metric_name: string | null;
  value: number | string | null;
  created_at: string;
}

interface ResourceRow {
  id: string;
  resource_type: string | null;
  current_usage: number | string | null;
  max_limit: number | string | null;
  created_at: string;
}

const toNumber = (value: number | string | null | undefined): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const latestMetric = (rows: HealthMetricRow[], name: string): number | null => {
  // rows are ordered newest first
  const row = rows.find(r => r.metric_name === name);
  return row ? toNumber(row.value) : null;
};

const buildSystemMetrics = (rows: HealthMetricRow[]): SystemMetrics[] => {
  if (!rows.length) return [];
  return [{
    id: rows[0].id,
    cpu_usage: latestMetric(rows, 'cpu_usage'),
    memory_usage: latestMetric(rows, 'memory_usage'),
    disk_usage: latestMetric(rows, 'disk_usage'),
    health_score: latestMetric(rows, 'health_score'),
    timestamp: rows[0].created_at,
    created_at: rows[0].created_at
  }];
};

const buildResourceMetrics = (rows: ResourceRow[], healthRows: HealthMetricRow[]): ResourceMetrics[] => {
  const storageRow = rows.find(r => (r.resource_type || '').toLowerCase().includes('storage'));
  if (!storageRow && !healthRows.length) return [];
  const anchor = storageRow || rows[0];
  return [{
    id: anchor?.id || healthRows[0].id,
    storage_used_gb: storageRow ? toNumber(storageRow.current_usage) : null,
    storage_total_gb: storageRow ? toNumber(storageRow.max_limit) : null,
    database_connections: latestMetric(healthRows, 'active_connections'),
    active_users: latestMetric(healthRows, 'active_users'),
    timestamp: anchor?.created_at || healthRows[0].created_at,
    created_at: anchor?.created_at || healthRows[0].created_at
  }];
};

export const useRealTimeSystemMetrics = () => {
  const [realtimeTick, setRealtimeTick] = useState(0);

  // Fetch the most recent stored health metric rows (newest first)
  const { data: healthRows, isLoading: systemLoading, error: systemError, refetch: refetchSystem } = useQuery({
    queryKey: ['real-time-system-metrics'],
    queryFn: async (): Promise<HealthMetricRow[]> => {
      const { data, error } = await supabase
        .from('system_health_metrics')
        .select('id, metric_name, value, created_at')
        .order('created_at', { ascending: false })
        .limit(60);

      if (error) throw error;
      return (data || []) as HealthMetricRow[];
    },
    refetchInterval: 30000,
    staleTime: 15000,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) => {
      // Only retry on network errors, not on permission errors
      if (error?.message?.includes('invalid input value for enum')) {
        return false;
      }
      return failureCount < 2;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  // Fetch the most recent stored resource utilization rows (newest first)
  const { data: resourceRows, isLoading: resourceLoading, error: resourceError, refetch: refetchResource } = useQuery({
    queryKey: ['real-time-resource-metrics'],
    queryFn: async (): Promise<ResourceRow[]> => {
      const { data, error } = await supabase
        .from('resource_utilization')
        .select('id, resource_type, current_usage, max_limit, created_at')
        .order('created_at', { ascending: false })
        .limit(30);

      if (error) throw error;
      return (data || []) as ResourceRow[];
    },
    refetchInterval: 30000,
    staleTime: 15000,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) => {
      if (error?.message?.includes('invalid input value for enum')) {
        return false;
      }
      return failureCount < 2;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  // Real-time: when a new row is stored, re-read the stored rows.
  useEffect(() => {
    if (systemError || resourceError) return;

    const systemChannel = supabase
      .channel('system-metrics-updates')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'system_health_metrics'
      }, () => {
        setRealtimeTick(tick => tick + 1);
        refetchSystem();
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'resource_utilization'
      }, () => {
        setRealtimeTick(tick => tick + 1);
        refetchResource();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(systemChannel);
    };
  }, [systemError, resourceError, refetchSystem, refetchResource]);

  const systemMetrics = buildSystemMetrics(healthRows || []);
  const resourceMetrics = buildResourceMetrics(resourceRows || [], healthRows || []);

  const currentSystemMetric = systemMetrics[0];
  const currentResourceMetric = resourceMetrics[0];

  return {
    systemMetrics,
    resourceMetrics,
    // null means "no stored value" - the screen must show that, not a number.
    currentCpuUsage: currentSystemMetric?.cpu_usage ?? null,
    currentMemoryUsage: currentSystemMetric?.memory_usage ?? null,
    currentDiskUsage: currentSystemMetric?.disk_usage ?? null,
    currentHealthScore: currentSystemMetric?.health_score ?? null,
    currentStorageUsed: currentResourceMetric?.storage_used_gb ?? null,
    currentStorageTotal: currentResourceMetric?.storage_total_gb ?? null,
    currentActiveUsers: currentResourceMetric?.active_users ?? null,
    lastUpdatedAt: currentSystemMetric?.created_at ?? currentResourceMetric?.created_at ?? null,
    hasData: systemMetrics.length > 0 || resourceMetrics.length > 0,
    isLoading: systemLoading || resourceLoading,
    hasRealtimeUpdates: realtimeTick > 0,
    error: systemError || resourceError
  };
};
