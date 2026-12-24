import { useCallback, useEffect, useState } from 'react';
import type {
  ActivityCategory,
  ActivityDashboardData,
  ActivityMonitorStatus,
  ActivitySettings,
  TrackedApplication,
  TrackedWebsite,
} from '../types/activity';

export function useActivity(onNotify?: (msg: string, type?: 'success' | 'error') => void) {
  const [status, setStatus] = useState<ActivityMonitorStatus | null>(null);
  const [dashboard, setDashboard] = useState<ActivityDashboardData | null>(null);
  const [settings, setSettings] = useState<ActivitySettings | null>(null);
  const [applications, setApplications] = useState<TrackedApplication[]>([]);
  const [websites, setWebsites] = useState<TrackedWebsite[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  });
  const [loading, setLoading] = useState(true);

  const refreshAll = useCallback(
    async (dateOverride?: string) => {
      const targetDate = dateOverride ?? selectedDate;
      try {
        const [stRes, dashRes, setRes, appsRes, webRes] = await Promise.all([
          window.trackMyProgress.activity.getStatus(),
          window.trackMyProgress.activity.getDashboard(targetDate),
          window.trackMyProgress.activity.getSettings(),
          window.trackMyProgress.activity.getApplications(),
          window.trackMyProgress.activity.getWebsites(),
        ]);

        if (stRes.success) setStatus(stRes.data);
        if (dashRes.success) setDashboard(dashRes.data);
        if (setRes.success) setSettings(setRes.data);
        if (appsRes.success) setApplications(appsRes.data);
        if (webRes.success) setWebsites(webRes.data);
      } finally {
        setLoading(false);
      }
    },
    [selectedDate]
  );

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    const unsubscribe = window.trackMyProgress.activity.onStatusChange((next) => {
      setStatus(next);
    });
    return unsubscribe;
  }, []);

  const setEnabled = useCallback(
    async (enabled: boolean) => {
      const res = await window.trackMyProgress.activity.setEnabled(enabled);
      if (!res.success) {
        onNotify?.(res.error, 'error');
        return;
      }
      setStatus(res.data);
      setSettings((prev) => (prev ? { ...prev, trackingEnabled: enabled } : prev));
      onNotify?.(enabled ? 'Activity tracking enabled.' : 'Activity tracking disabled.');
      void refreshAll();
    },
    [onNotify, refreshAll]
  );

  const pause = useCallback(async () => {
    const res = await window.trackMyProgress.activity.pause();
    if (!res.success) {
      onNotify?.(res.error, 'error');
      return;
    }
    setStatus(res.data);
    onNotify?.('Activity tracking paused.');
    void refreshAll();
  }, [onNotify, refreshAll]);

  const resume = useCallback(async () => {
    const res = await window.trackMyProgress.activity.resume();
    if (!res.success) {
      onNotify?.(res.error, 'error');
      return;
    }
    setStatus(res.data);
    onNotify?.('Activity tracking resumed.');
    void refreshAll();
  }, [onNotify, refreshAll]);

  const updateSettings = useCallback(
    async (partial: Partial<ActivitySettings>) => {
      const res = await window.trackMyProgress.activity.updateSettings(partial);
      if (!res.success) {
        onNotify?.(res.error, 'error');
        return;
      }
      setSettings(res.data);
      onNotify?.('Activity privacy settings saved.');
      void refreshAll();
    },
    [onNotify, refreshAll]
  );

  const updateAppRule = useCallback(
    async (id: number, payload: { category?: ActivityCategory; isExcluded?: boolean }) => {
      const res = await window.trackMyProgress.activity.updateApplicationRule(id, payload);
      if (!res.success) {
        onNotify?.(res.error, 'error');
        return;
      }
      await refreshAll();
      onNotify?.(`Updated rule for ${res.data.display_name}.`);
    },
    [onNotify, refreshAll]
  );

  const updateWebsiteRule = useCallback(
    async (id: number, payload: { category?: ActivityCategory; isExcluded?: boolean }) => {
      const res = await window.trackMyProgress.activity.updateWebsiteRule(id, payload);
      if (!res.success) {
        onNotify?.(res.error, 'error');
        return;
      }
      await refreshAll();
      onNotify?.(`Updated rule for ${res.data.domain}.`);
    },
    [onNotify, refreshAll]
  );

  const addWebsiteRule = useCallback(
    async (domain: string, category: ActivityCategory) => {
      const res = await window.trackMyProgress.activity.addWebsiteRule({ domain, category });
      if (!res.success) {
        onNotify?.(res.error, 'error');
        throw new Error(res.error);
      }
      await refreshAll();
      onNotify?.(`Saved website rule for ${res.data.domain}.`);
    },
    [onNotify, refreshAll]
  );

  const reclassifySession = useCallback(
    async (id: number, category: ActivityCategory) => {
      const res = await window.trackMyProgress.activity.reclassifySession(id, {
        category,
        applyAsRule: true,
      });
      if (!res.success) {
        onNotify?.(res.error, 'error');
        return;
      }
      await refreshAll();
      onNotify?.(`Reclassified as ${category}. Future visits will follow this rule.`);
    },
    [onNotify, refreshAll]
  );

  const clearHistory = useCallback(async () => {
    const res = await window.trackMyProgress.activity.clearHistory();
    if (!res.success) {
      onNotify?.(res.error, 'error');
      return;
    }
    await refreshAll();
    onNotify?.(`Cleared ${res.data.deletedSessions} activity session(s).`);
  }, [onNotify, refreshAll]);

  const requestPermission = useCallback(async () => {
    const res = await window.trackMyProgress.activity.requestPermission();
    if (!res.success) {
      onNotify?.(res.error, 'error');
    }
  }, [onNotify]);

  return {
    status,
    dashboard,
    settings,
    applications,
    websites,
    selectedDate,
    setSelectedDate,
    loading,
    refreshAll,
    setEnabled,
    pause,
    resume,
    updateSettings,
    updateAppRule,
    updateWebsiteRule,
    addWebsiteRule,
    reclassifySession,
    clearHistory,
    requestPermission,
  };
}
