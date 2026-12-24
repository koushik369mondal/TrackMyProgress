import React, { useMemo, useState } from 'react';
import {
  Activity as ActivityIcon,
  AlertTriangle,
  AppWindow,
  Ban,
  CheckCircle2,
  Clock,
  Globe,
  Monitor,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type { ActivityCategory, ActivityMonitorStatus } from '../types/activity';
import { useActivity } from '../hooks/useActivity';
import { formatDurationShort } from '../utils/formatDuration';
import { formatLocalTime } from '../utils/dateUtils';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { EmptyState } from '../components/common/EmptyState';
import { Loading } from '../components/common/Loading';

interface ActivityProps {
  onNotify: (message: string, type?: 'success' | 'error') => void;
  onStatusSync?: (active: boolean) => void;
}

type ActivityTab = 'overview' | 'rules' | 'privacy';

const CATEGORY_META: Record<
  ActivityCategory,
  { label: string; color: string; bg: string; border: string; text: string }
> = {
  productive: {
    label: 'Productive',
    color: '#10B981',
    bg: 'bg-emerald-500/12',
    border: 'border-emerald-500/30',
    text: 'text-emerald-400',
  },
  distracting: {
    label: 'Distracting',
    color: '#F43F5E',
    bg: 'bg-rose-500/12',
    border: 'border-rose-500/30',
    text: 'text-rose-400',
  },
  neutral: {
    label: 'Neutral',
    color: '#64748B',
    bg: 'bg-slate-500/12',
    border: 'border-slate-500/30',
    text: 'text-slate-300',
  },
  unknown: {
    label: 'Unknown',
    color: '#F59E0B',
    bg: 'bg-amber-500/12',
    border: 'border-amber-500/30',
    text: 'text-amber-400',
  },
};

function formatUrlDetectionLabel(status: ActivityMonitorStatus['urlDetectionStatus']): string {
  switch (status) {
    case 'live_uia':
      return 'Live (UIA Address Bar)';
    case 'live_ax':
      return 'Live (macOS AX)';
    case 'fallback_title':
      return 'Fallback (Window Title)';
    case 'private_excluded':
      return 'Excluded (Private)';
    case 'permission_missing':
      return 'Permission Needed';
    case 'unavailable':
      return 'Unavailable';
    default:
      return 'Standby';
  }
}

function formatPermissionLabel(status: ActivityMonitorStatus['permissionStatus']): string {
  switch (status) {
    case 'not_required':
      return 'Not Required (Windows)';
    case 'granted':
      return 'Granted';
    case 'missing':
      return 'Action Required';
    default:
      return 'Pending Check';
  }
}

function formatDetectionBadge(method: string): string {
  switch (method) {
    case 'uia_url':
      return 'UIA URL';
    case 'ax_url':
      return 'AX URL';
    case 'window_title':
      return 'Title';
    default:
      return 'App';
  }
}

export const Activity: React.FC<ActivityProps> = ({ onNotify, onStatusSync }) => {
  const act = useActivity(onNotify);
  const [tab, setTab] = useState<ActivityTab>('overview');
  const [ruleSearch, setRuleSearch] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [newDomainCategory, setNewDomainCategory] = useState<ActivityCategory>('productive');
  const [showClearModal, setShowClearModal] = useState(false);
  const [clearing, setClearing] = useState(false);

  React.useEffect(() => {
    if (act.status && onStatusSync) {
      onStatusSync(act.status.trackingEnabled && !act.status.paused && !act.status.isSleeping);
    }
  }, [act.status, onStatusSync]);

  const filteredApps = useMemo(() => {
    const q = ruleSearch.trim().toLowerCase();
    if (!q) return act.applications;
    return act.applications.filter(
      (a) =>
        a.display_name.toLowerCase().includes(q) || a.process_name.toLowerCase().includes(q)
    );
  }, [act.applications, ruleSearch]);

  const filteredWebsites = useMemo(() => {
    const q = ruleSearch.trim().toLowerCase();
    if (!q) return act.websites;
    return act.websites.filter(
      (w) => w.domain.toLowerCase().includes(q) || w.display_name.toLowerCase().includes(q)
    );
  }, [act.websites, ruleSearch]);

  if (act.loading || !act.status || !act.settings || !act.dashboard) {
    return <Loading label="Loading activity monitor…" />;
  }

  const { status, dashboard, settings } = act;
  const isTracking = status.trackingEnabled;
  const isActive = isTracking && !status.paused && !status.isSleeping;

  const handleAddWebsiteRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDomain.trim()) return;
    try {
      await act.addWebsiteRule(newDomain.trim(), newDomainCategory);
      setNewDomain('');
    } catch {
      // Handled via notification
    }
  };

  const handleClearHistory = async () => {
    setClearing(true);
    try {
      await act.clearHistory();
      setShowClearModal(false);
    } finally {
      setClearing(false);
    }
  };

  const totalBarDenom = Math.max(1, dashboard.totalSeconds);

  return (
    <div className="space-y-5">
      {/* Control Header Card */}
      <div className="bg-[#12161E] border border-[#1E2430] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${
                isActive
                  ? status.isIdle
                    ? 'bg-amber-500/12 border-amber-500/30 text-amber-400'
                    : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-400'
                  : 'bg-[#171C26] border-[#262E3E] text-[#64748B]'
              }`}
            >
              <ActivityIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-semibold text-[#F1F3F9]">
                  Built-in Desktop Activity Monitor
                </h2>
                <span
                  className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                    !isTracking
                      ? 'bg-[#171C26] border-[#2A3344] text-[#94A3B8]'
                      : status.isSleeping
                      ? 'bg-indigo-500/12 border-indigo-500/30 text-indigo-300'
                      : status.paused
                      ? 'bg-amber-500/12 border-amber-500/30 text-amber-300'
                      : status.isIdle
                      ? 'bg-amber-500/12 border-amber-500/30 text-amber-300'
                      : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                  }`}
                >
                  {!isTracking
                    ? 'Disabled'
                    : status.isSleeping
                    ? 'Sleeping'
                    : status.paused
                    ? 'Paused'
                    : status.isIdle
                    ? 'Idle'
                    : 'Active'}
                </span>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5 truncate">
                {isTracking && status.currentApp ? (
                  <>
                    Current:{' '}
                    <span className="text-[#CBD5E1] font-medium">{status.currentApp}</span>
                    {status.currentDomain ? (
                      <span className="text-blue-400"> · {status.currentDomain}</span>
                    ) : null}
                  </>
                ) : (
                  '100% local & extension-free. Tracks foreground usage only while enabled.'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void act.refreshAll()}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Refresh
            </Button>

            {isTracking &&
              (status.paused ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void act.resume()}
                  icon={<Play className="w-3.5 h-3.5 fill-current" />}
                >
                  Resume
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void act.pause()}
                  icon={<Pause className="w-3.5 h-3.5" />}
                >
                  Pause
                </Button>
              ))}

            <Button
              variant={isTracking ? 'danger' : 'primary'}
              size="sm"
              onClick={() => void act.setEnabled(!isTracking)}
            >
              {isTracking ? 'Disable Tracking' : 'Enable Activity Tracking'}
            </Button>
          </div>
        </div>

        {/* Status pills strip (honest capability indicators) */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 pt-3 border-t border-[#1A202B] text-xs">
          <StatusPill
            label="Tracking"
            value={!isTracking ? 'Disabled' : status.paused ? 'Paused' : status.isIdle ? 'Idle' : 'Running'}
            tone={!isTracking ? 'muted' : status.paused || status.isIdle ? 'amber' : 'green'}
          />
          <StatusPill
            label="App Monitoring"
            value={
              status.appMonitoringStatus === 'active'
                ? 'Active'
                : status.appMonitoringStatus === 'paused'
                ? 'Paused'
                : status.appMonitoringStatus === 'unavailable'
                ? 'Unavailable'
                : 'Stopped'
            }
            tone={
              status.appMonitoringStatus === 'active'
                ? 'green'
                : status.appMonitoringStatus === 'unavailable'
                ? 'red'
                : 'muted'
            }
          />
          <StatusPill
            label="Browser Monitor"
            value={
              status.browserMonitoringStatus === 'active'
                ? 'Chrome / Brave'
                : status.browserMonitoringStatus === 'permission_missing'
                ? 'Permission Needed'
                : status.browserMonitoringStatus === 'unavailable'
                ? 'Unavailable'
                : 'Standby'
            }
            tone={
              status.browserMonitoringStatus === 'active'
                ? 'green'
                : status.browserMonitoringStatus === 'permission_missing'
                ? 'amber'
                : 'muted'
            }
          />
          <StatusPill
            label="URL Detection"
            value={formatUrlDetectionLabel(status.urlDetectionStatus)}
            tone={
              status.urlDetectionStatus === 'live_uia' || status.urlDetectionStatus === 'live_ax'
                ? 'green'
                : status.urlDetectionStatus === 'fallback_title' ||
                  status.urlDetectionStatus === 'permission_missing'
                ? 'amber'
                : 'muted'
            }
          />
          <StatusPill
            label="OS Permissions"
            value={formatPermissionLabel(status.permissionStatus)}
            tone={
              status.permissionStatus === 'granted' || status.permissionStatus === 'not_required'
                ? 'green'
                : status.permissionStatus === 'missing'
                ? 'amber'
                : 'muted'
            }
          />
        </div>

        {/* Helper error notice */}
        {status.lastError && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-500/8 border border-amber-500/25 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{status.lastError}</span>
          </div>
        )}

        {/* macOS Accessibility Permission prompt */}
        {status.permissionStatus === 'missing' && (
          <div className="flex items-center justify-between gap-4 flex-wrap p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30">
            <div className="flex items-start gap-2.5 min-w-0">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-100 leading-relaxed">
                <span className="font-semibold">Accessibility Permission Required (macOS):</span>{' '}
                To read active window titles and Chrome/Brave address bars, allow TrackMyProgress in{' '}
                <span className="font-medium">
                  System Settings → Privacy &amp; Security → Accessibility
                </span>
                .
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void act.requestPermission()}>
              Open Accessibility Settings
            </Button>
          </div>
        )}
      </div>

      {/* Navigation tabs + Date selector */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0F1218] border border-[#1E2430]">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'rules', label: 'Rules & Exclusions' },
              { id: 'privacy', label: 'Privacy & Settings' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-[#1A2130] text-[#F8FAFC]'
                  : 'text-[#64748B] hover:text-[#CBD5E1]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <input
            type="date"
            aria-label="Filter activity date"
            value={act.selectedDate}
            onChange={(e) => act.setSelectedDate(e.target.value)}
            className="h-9 px-3 rounded-lg bg-[#0D1017] border border-[#222A38] focus:border-blue-500 focus:outline-none text-xs text-[#E2E8F0]"
          />
        )}
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="space-y-5">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-[#12161E] border border-[#1E2430] rounded-xl p-4">
              <div className="text-xs text-[#64748B]">Tracked Time</div>
              <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#F1F3F9]">
                {formatDurationShort(dashboard.totalSeconds)}
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                {dashboard.appSwitches} app switches · {dashboard.tabSwitches} tab switches
              </div>
            </div>

            <div className="bg-[#12161E] border border-[#1E2430] rounded-xl p-4">
              <div className="text-xs text-emerald-400">Productive</div>
              <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#F1F3F9]">
                {formatDurationShort(dashboard.productiveSeconds)}
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                {Math.round((dashboard.productiveSeconds / totalBarDenom) * 100)}% of tracked time
              </div>
            </div>

            <div className="bg-[#12161E] border border-[#1E2430] rounded-xl p-4">
              <div className="text-xs text-rose-400">Distracting</div>
              <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#F1F3F9]">
                {formatDurationShort(dashboard.distractingSeconds)}
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                {Math.round((dashboard.distractingSeconds / totalBarDenom) * 100)}% of tracked time
              </div>
            </div>

            <div className="bg-[#12161E] border border-[#1E2430] rounded-xl p-4">
              <div className="text-xs text-blue-400">Focus Score</div>
              <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#F1F3F9]">
                {dashboard.focusScore}%
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                Idle logged: {formatDurationShort(dashboard.idleSeconds)}
              </div>
            </div>
          </div>

          {/* Breakdown bar */}
          {dashboard.totalSeconds > 0 && (
            <div className="bg-[#12161E] border border-[#1E2430] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#E2E8F0]">Category Breakdown</span>
                <div className="flex items-center gap-4 text-[11px] text-[#94A3B8]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-sm bg-emerald-500" />
                    Productive
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-sm bg-rose-500" />
                    Distracting
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-sm bg-slate-500" />
                    Neutral
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-sm bg-amber-500" />
                    Unknown
                  </span>
                </div>
              </div>
              <div className="h-3 rounded-full bg-[#0D1017] overflow-hidden flex">
                <div
                  className="bg-emerald-500 h-full"
                  style={{ width: `${(dashboard.productiveSeconds / totalBarDenom) * 100}%` }}
                />
                <div
                  className="bg-rose-500 h-full"
                  style={{ width: `${(dashboard.distractingSeconds / totalBarDenom) * 100}%` }}
                />
                <div
                  className="bg-slate-500 h-full"
                  style={{ width: `${(dashboard.neutralSeconds / totalBarDenom) * 100}%` }}
                />
                <div
                  className="bg-amber-500 h-full"
                  style={{ width: `${(dashboard.unknownSeconds / totalBarDenom) * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* Top Apps & Top Websites */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#12161E] border border-[#1E2430] rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <AppWindow className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-semibold text-[#F1F3F9]">Top Applications</h3>
              </div>
              {dashboard.topApplications.length === 0 ? (
                <EmptyState
                  compact
                  icon={<Monitor className="w-5 h-5" />}
                  title="No application activity recorded"
                  description="Enable Activity Tracking to record foreground application usage."
                />
              ) : (
                <div className="space-y-2.5">
                  {dashboard.topApplications.map((item) => {
                    const meta = CATEGORY_META[item.category];
                    return (
                      <div key={item.key} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[#E2E8F0] font-medium truncate">
                              {item.label}
                            </span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded border ${meta.bg} ${meta.border} ${meta.text}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <span className="font-mono tabular-nums text-[#CBD5E1] shrink-0">
                            {formatDurationShort(item.totalSeconds)}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#0D1017] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(4, (item.totalSeconds / totalBarDenom) * 100)}%`,
                              backgroundColor: meta.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-[#12161E] border border-[#1E2430] rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <Globe className="w-4 h-4 text-purple-400" />
                <h3 className="text-sm font-semibold text-[#F1F3F9]">Top Website Domains</h3>
              </div>
              {dashboard.topWebsites.length === 0 ? (
                <EmptyState
                  compact
                  icon={<Globe className="w-5 h-5" />}
                  title="No browser domains detected"
                  description="When Chrome or Brave exposes an accessible address bar, domains appear here automatically (paths and queries are discarded)."
                />
              ) : (
                <div className="space-y-2.5">
                  {dashboard.topWebsites.map((item) => {
                    const meta = CATEGORY_META[item.category];
                    return (
                      <div key={item.key} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[#E2E8F0] font-medium truncate">
                              {item.label}
                            </span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded border ${meta.bg} ${meta.border} ${meta.text}`}
                            >
                              {meta.label}
                            </span>
                            {item.detectionMethod && (
                              <span className="text-[10px] text-[#64748B]">
                                {formatDetectionBadge(item.detectionMethod)}
                              </span>
                            )}
                          </div>
                          <span className="font-mono tabular-nums text-[#CBD5E1] shrink-0">
                            {formatDurationShort(item.totalSeconds)}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#0D1017] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(4, (item.totalSeconds / totalBarDenom) * 100)}%`,
                              backgroundColor: meta.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Recent Activity Sessions with inline reclassification */}
          <div className="bg-[#12161E] border border-[#1E2430] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#1A202B] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#94A3B8]" />
                <h3 className="text-sm font-semibold text-[#F1F3F9]">Recent Activity Log</h3>
              </div>
              <span className="text-xs text-[#64748B]">
                Change a category to auto-create a user rule
              </span>
            </div>

            {dashboard.recentSessions.length === 0 ? (
              <EmptyState
                compact
                icon={<ActivityIcon className="w-5 h-5" />}
                title="No activity intervals for this date"
                description="Foreground activity intervals appear once you enable tracking and switch apps."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#1E2430] bg-[#0F131A] text-[11px] uppercase tracking-wider text-[#64748B]">
                      <th className="py-2.5 px-5">App / Domain</th>
                      <th className="py-2.5 px-4">Window Title</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Time</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Source</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Duration</th>
                      <th className="py-2.5 px-5 text-right whitespace-nowrap">Category</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A202B]">
                    {dashboard.recentSessions.map((sess) => (
                      <tr key={sess.id} className="hover:bg-[#161B25]">
                        <td className="py-3 px-5 whitespace-nowrap">
                          <div className="font-medium text-[#E2E8F0]">{sess.app_name}</div>
                          {sess.domain && (
                            <div className="text-[11px] text-blue-400">{sess.domain}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 max-w-[300px] truncate text-[#94A3B8]">
                          {sess.window_title || <span className="italic text-[#475569]">Hidden</span>}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap tabular-nums text-[#94A3B8]">
                          {formatLocalTime(sess.start_time)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#171C26] border border-[#232B3A] text-[#94A3B8]">
                            {formatDetectionBadge(sess.detection_method)}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-mono tabular-nums text-[#E2E8F0]">
                          {formatDurationShort(sess.duration_seconds)}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <select
                            aria-label={`Category for ${sess.app_name}`}
                            value={sess.category}
                            onChange={(e) =>
                              void act.reclassifySession(
                                sess.id,
                                e.target.value as ActivityCategory
                              )
                            }
                            className="h-7 px-2 rounded-md bg-[#0D1017] border border-[#242C3B] text-[11px] text-[#E2E8F0] cursor-pointer"
                          >
                            <option value="productive">Productive</option>
                            <option value="distracting">Distracting</option>
                            <option value="neutral">Neutral</option>
                            <option value="unknown">Unknown</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* RULES & EXCLUSIONS TAB */}
      {tab === 'rules' && (
        <div className="space-y-5">
          <div className="bg-[#12161E] border border-[#1E2430] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={ruleSearch}
              onChange={(e) => setRuleSearch(e.target.value)}
              placeholder="Search applications or domains…"
              className="w-full sm:w-72 h-9 px-3 rounded-lg bg-[#0D1017] border border-[#222A38] focus:border-blue-500 focus:outline-none text-xs text-[#F1F3F9] placeholder-[#475569]"
            />

            <form onSubmit={handleAddWebsiteRule} className="flex items-center gap-2 flex-wrap">
              <input
                type="text"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="Add domain (e.g. leetcode.com)"
                className="w-52 h-9 px-3 rounded-lg bg-[#0D1017] border border-[#222A38] focus:border-blue-500 focus:outline-none text-xs text-[#F1F3F9] placeholder-[#475569]"
              />
              <select
                value={newDomainCategory}
                onChange={(e) => setNewDomainCategory(e.target.value as ActivityCategory)}
                className="h-9 px-2.5 rounded-lg bg-[#0D1017] border border-[#222A38] text-xs text-[#E2E8F0]"
              >
                <option value="productive">Productive</option>
                <option value="distracting">Distracting</option>
                <option value="neutral">Neutral</option>
              </select>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
              >
                Add Rule
              </Button>
            </form>
          </div>

          <p className="text-[11px] text-[#64748B]">
            Priority order: <span className="text-[#CBD5E1]">1. User website rule</span> →{' '}
            <span className="text-[#CBD5E1]">2. User app rule</span> →{' '}
            <span className="text-[#CBD5E1]">3. Default website rule</span> →{' '}
            <span className="text-[#CBD5E1]">4. Default app rule</span> →{' '}
            <span className="text-[#CBD5E1]">5. Unknown</span>.
          </p>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Website rules */}
            <div className="bg-[#12161E] border border-[#1E2430] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#1A202B] flex items-center gap-2">
                <Globe className="w-4 h-4 text-purple-400" />
                <h3 className="text-sm font-semibold text-[#F1F3F9]">
                  Website Rules ({filteredWebsites.length})
                </h3>
              </div>
              <div className="divide-y divide-[#1A202B] max-h-[420px] overflow-y-auto">
                {filteredWebsites.map((site) => (
                  <div
                    key={site.id}
                    className="px-5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#E2E8F0] truncate">{site.domain}</div>
                      <div className="text-[10px] text-[#64748B] capitalize">
                        {site.rule_source} rule · {formatDurationShort(site.total_seconds)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={site.category}
                        onChange={(e) =>
                          void act.updateWebsiteRule(site.id, {
                            category: e.target.value as ActivityCategory,
                          })
                        }
                        className="h-7 px-2 rounded bg-[#0D1017] border border-[#242C3B] text-[11px] text-[#E2E8F0]"
                      >
                        <option value="productive">Productive</option>
                        <option value="distracting">Distracting</option>
                        <option value="neutral">Neutral</option>
                        <option value="unknown">Unknown</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          void act.updateWebsiteRule(site.id, { isExcluded: !site.is_excluded })
                        }
                        title={site.is_excluded ? 'Stop excluding domain' : 'Exclude domain'}
                        className={`p-1.5 rounded border transition-colors cursor-pointer ${
                          site.is_excluded
                            ? 'bg-rose-500/15 border-rose-500/35 text-rose-400'
                            : 'bg-[#0D1017] border-[#242C3B] text-[#64748B] hover:text-[#CBD5E1]'
                        }`}
                      >
                        <Ban className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Application rules */}
            <div className="bg-[#12161E] border border-[#1E2430] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#1A202B] flex items-center gap-2">
                <AppWindow className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-semibold text-[#F1F3F9]">
                  Application Rules ({filteredApps.length})
                </h3>
              </div>
              <div className="divide-y divide-[#1A202B] max-h-[420px] overflow-y-auto">
                {filteredApps.map((app) => (
                  <div
                    key={app.id}
                    className="px-5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#E2E8F0] truncate">
                        {app.display_name}
                      </div>
                      <div className="text-[10px] text-[#64748B] truncate">
                        {app.process_name} · {app.rule_source} ·{' '}
                        {formatDurationShort(app.total_seconds)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={app.category}
                        onChange={(e) =>
                          void act.updateAppRule(app.id, {
                            category: e.target.value as ActivityCategory,
                          })
                        }
                        className="h-7 px-2 rounded bg-[#0D1017] border border-[#242C3B] text-[11px] text-[#E2E8F0]"
                      >
                        <option value="productive">Productive</option>
                        <option value="distracting">Distracting</option>
                        <option value="neutral">Neutral</option>
                        <option value="unknown">Unknown</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          void act.updateAppRule(app.id, { isExcluded: !app.is_excluded })
                        }
                        title={app.is_excluded ? 'Stop excluding app' : 'Exclude app'}
                        className={`p-1.5 rounded border transition-colors cursor-pointer ${
                          app.is_excluded
                            ? 'bg-rose-500/15 border-rose-500/35 text-rose-400'
                            : 'bg-[#0D1017] border-[#242C3B] text-[#64748B] hover:text-[#CBD5E1]'
                        }`}
                      >
                        <Ban className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRIVACY & SETTINGS TAB */}
      {tab === 'privacy' && (
        <div className="max-w-3xl space-y-5">
          <div className="bg-[#12161E] border border-[#1E2430] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#1A202B] flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-emerald-400" />
              <div>
                <h3 className="text-sm font-semibold text-[#F1F3F9]">Privacy Guarantees</h3>
                <p className="text-xs text-[#64748B]">
                  All monitoring happens locally inside TrackMyProgress with zero external network
                  transmission.
                </p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-emerald-300/90">
                {[
                  'Local SQLite storage only',
                  'No cloud transmission or analytics',
                  'No screenshots captured',
                  'No keystroke or clipboard logging',
                  'No password or form collection',
                  'No browser page-content scraping',
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/8 border border-emerald-500/20"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className="divide-y divide-[#1A202B] pt-2">
                <ToggleRow
                  title="Exclude Private / Incognito Browsing"
                  description="Skips tracking Chrome Incognito and Brave Private windows completely."
                  checked={settings.excludePrivateBrowsing}
                  onChange={(checked) =>
                    void act.updateSettings({ excludePrivateBrowsing: checked })
                  }
                />
                <ToggleRow
                  title="Store Website Domains Only"
                  description="Discards URL paths, query strings, and tokens immediately in memory (e.g. stores github.com instead of full URLs)."
                  checked={settings.storeDomainsOnly}
                  onChange={(checked) => void act.updateSettings({ storeDomainsOnly: checked })}
                />
                <ToggleRow
                  title="Store Window Titles"
                  description="Turn off to keep only application names and domains without saving window titles."
                  checked={settings.storeWindowTitles}
                  onChange={(checked) => void act.updateSettings({ storeWindowTitles: checked })}
                />
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-[#E2E8F0]">Idle Threshold</div>
                    <div className="text-xs text-[#64748B]">
                      Stops counting usage after this period of keyboard/mouse inactivity.
                    </div>
                  </div>
                  <select
                    value={settings.idleThresholdSeconds}
                    onChange={(e) =>
                      void act.updateSettings({ idleThresholdSeconds: Number(e.target.value) })
                    }
                    className="h-9 px-3 rounded-lg bg-[#0D1017] border border-[#242C3B] text-xs text-[#E2E8F0]"
                  >
                    <option value={60}>1 minute</option>
                    <option value={180}>3 minutes</option>
                    <option value={300}>5 minutes</option>
                    <option value={600}>10 minutes</option>
                    <option value={900}>15 minutes</option>
                  </select>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-[#E2E8F0]">Sampling Interval</div>
                    <div className="text-xs text-[#64748B]">
                      Higher intervals reduce CPU usage; lower intervals catch rapid switches sooner.
                    </div>
                  </div>
                  <select
                    value={settings.pollIntervalMs}
                    onChange={(e) =>
                      void act.updateSettings({ pollIntervalMs: Number(e.target.value) })
                    }
                    className="h-9 px-3 rounded-lg bg-[#0D1017] border border-[#242C3B] text-xs text-[#E2E8F0]"
                  >
                    <option value={1000}>1.0s</option>
                    <option value={1500}>1.5s</option>
                    <option value={2500}>2.5s</option>
                    <option value={5000}>5.0s</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#12161E] border border-rose-500/20 rounded-xl px-6 py-4 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="text-sm font-semibold text-rose-400">Clear Activity History</div>
              <div className="text-xs text-[#64748B] mt-0.5">
                Deletes all recorded activity intervals and events. Your study sessions, subjects,
                and custom rules are preserved.
              </div>
            </div>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setShowClearModal(true)}
              icon={<Trash2 className="w-3.5 h-3.5" />}
            >
              Clear History
            </Button>
          </div>
        </div>
      )}

      {/* Clear Activity History Modal */}
      <Modal
        open={showClearModal}
        onClose={() => !clearing && setShowClearModal(false)}
        title="Clear Activity History?"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#CBD5E1] leading-relaxed">
            This will permanently delete all recorded desktop activity intervals and switching
            events. Your study timer sessions, notes, subjects, and custom classification rules
            will remain untouched.
          </p>
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#1E2430]">
            <Button variant="ghost" disabled={clearing} onClick={() => setShowClearModal(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={clearing}
              onClick={() => void handleClearHistory()}
            >
              Clear Activity History
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

const StatusPill: React.FC<{
  label: string;
  value: string;
  tone: 'green' | 'amber' | 'red' | 'muted';
}> = ({ label, value, tone }) => {
  const toneClass = {
    green: 'text-emerald-400',
    amber: 'text-amber-400',
    red: 'text-rose-400',
    muted: 'text-[#94A3B8]',
  }[tone];

  return (
    <div className="px-3 py-2 rounded-lg bg-[#0D1017] border border-[#1E2430]">
      <div className="text-[10px] uppercase tracking-wider text-[#475569]">{label}</div>
      <div className={`mt-0.5 text-xs font-medium truncate ${toneClass}`}>{value}</div>
    </div>
  );
};

const ToggleRow: React.FC<{
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ title, description, checked, onChange }) => {
  return (
    <div className="py-3.5 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="text-sm font-medium text-[#E2E8F0]">{title}</div>
        <div className="text-xs text-[#64748B] mt-0.5">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`w-10 h-5.5 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer border ${
          checked
            ? 'bg-emerald-500/80 border-emerald-400/50'
            : 'bg-[#171C26] border-[#2A3344]'
        }`}
      >
        <div
          className={`w-4 h-4 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-4.5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
};
