import React from 'react';
import { Play, Timer } from 'lucide-react';
import { formatHeaderDate } from '../../utils/dateUtils';
import { formatTimerHMS } from '../../utils/formatDuration';
import type { Session } from '../../types/session';
import { Button } from '../common/Button';

interface HeaderProps {
  title: string;
  subtitle?: string;
  activeSession: Session | null;
  elapsedSeconds: number;
  onQuickStart: () => void;
  onOpenTimer: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  activeSession,
  elapsedSeconds,
  onQuickStart,
  onOpenTimer,
}) => {
  const todayFormatted = formatHeaderDate();

  return (
    <header className="h-[64px] shrink-0 px-7 bg-[#0B0D12] border-b border-[#1A202B] flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold text-[#F1F3F9] tracking-tight truncate">
            {title}
          </h1>
          {subtitle && (
            <span className="hidden sm:inline-block text-xs text-[#64748B] truncate">
              {subtitle}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <span className="hidden md:inline-block text-xs text-[#64748B] font-medium">
          {todayFormatted}
        </span>

        {activeSession ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenTimer}
            icon={
              <span
                className={`w-2 h-2 rounded-full ${
                  activeSession.status === 'running'
                    ? 'bg-emerald-400 animate-pulse'
                    : 'bg-amber-400'
                }`}
              />
            }
          >
            <span className="truncate max-w-[120px]">{activeSession.subject_name}</span>
            <span className="font-mono tabular-nums text-[#F1F3F9]">
              {formatTimerHMS(elapsedSeconds)}
            </span>
            <Timer className="w-3.5 h-3.5 text-[#64748B]" />
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            onClick={onQuickStart}
            icon={<Play className="w-3.5 h-3.5 fill-current" />}
          >
            Start Studying
          </Button>
        )}
      </div>
    </header>
  );
};
