import React from 'react';
import {
  Activity,
  BookMarked,
  Clock,
  Database,
  History,
  LayoutDashboard,
  Settings,
  Timer,
  WifiOff,
} from 'lucide-react';
import { formatTimerHMS } from '../../utils/formatDuration';
import type { Session } from '../../types/session';

export type NavPage = 'dashboard' | 'subjects' | 'timer' | 'history' | 'activity' | 'settings';

interface SidebarProps {
  currentPage: NavPage;
  onNavigate: (page: NavPage) => void;
  activeSession: Session | null;
  elapsedSeconds: number;
  appVersion: string;
  activityActive?: boolean;
}

const NAV_ITEMS: Array<{
  id: NavPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'subjects', label: 'My Subjects', icon: BookMarked },
  { id: 'timer', label: 'Study Timer', icon: Timer },
  { id: 'history', label: 'Session History', icon: History },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onNavigate,
  activeSession,
  elapsedSeconds,
  appVersion,
  activityActive = false,
}) => {
  return (
    <aside className="w-[244px] shrink-0 bg-[#0F1218] border-r border-[#1E2430] flex flex-col select-none">
      {/* Brand header */}
      <div className="px-5 pt-5 pb-4 border-b border-[#1A202B]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#161B26] border border-[#263042] flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4 text-blue-400" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#F1F3F9] tracking-tight leading-tight">
              TrackMyProgress
            </div>
            <div className="text-[10px] text-[#64748B] truncate mt-0.5">
              Track. Measure. Improve.
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-2.5 pb-1.5 text-[10px] font-medium uppercase tracking-wider text-[#475569]">
          Workspace
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.id;
          const showLiveBadge = item.id === 'timer' && activeSession !== null;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
                active
                  ? 'bg-[#191F2B] text-[#F8FAFC] border border-[#283142]'
                  : 'text-[#94A3B8] hover:text-[#E2E8F0] hover:bg-[#151A23] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-[#F1F3F9]' : 'text-[#64748B]'}`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {showLiveBadge && (
                <span className="flex items-center gap-1.5 text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-[#0D1017] border border-[#263042] text-[#E2E8F0]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      activeSession.status === 'running'
                        ? 'bg-emerald-400 animate-pulse'
                        : 'bg-amber-400'
                    }`}
                  />
                  {formatTimerHMS(elapsedSeconds)}
                </span>
              )}
              {item.id === 'activity' && activityActive && (
                <span
                  className="w-2 h-2 rounded-full bg-emerald-400/90 shrink-0"
                  title="Activity monitoring active"
                />
              )}
            </button>
          );
        })}

        {/* Compact active session indicator card */}
        {activeSession && currentPage !== 'timer' && (
          <button
            type="button"
            onClick={() => onNavigate('timer')}
            className="mt-4 w-full text-left p-3 rounded-xl bg-[#131822] border border-[#232B3A] hover:border-[#344056] transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="flex items-center gap-1.5 font-medium text-[#CBD5E1]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    activeSession.status === 'running'
                      ? 'bg-emerald-400 animate-pulse'
                      : 'bg-amber-400'
                  }`}
                />
                {activeSession.status === 'running' ? 'Studying now' : 'Paused'}
              </span>
              <span className="font-mono tabular-nums text-[#F1F3F9]">
                {formatTimerHMS(elapsedSeconds)}
              </span>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2 h-2 rounded-sm shrink-0"
                style={{ backgroundColor: activeSession.subject_color }}
              />
              <span className="text-xs text-[#94A3B8] truncate">{activeSession.subject_name}</span>
            </div>
          </button>
        )}
      </nav>

      {/* Footer status */}
      <div className="px-4 py-3.5 border-t border-[#1A202B] space-y-2.5 bg-[#0D1016]">
        <div className="flex items-center justify-between text-[11px] text-[#64748B]">
          <span className="flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-emerald-500/80" />
            <span>Database: Local</span>
          </span>
          <span className="flex items-center gap-1 text-[#64748B]" title="Works 100% offline">
            <WifiOff className="w-3 h-3" />
            <span>Offline</span>
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[#94A3B8] font-medium">TrackMyProgress</span>
          <span className="font-mono text-[#475569]">v{appVersion}</span>
        </div>
      </div>
    </aside>
  );
};
