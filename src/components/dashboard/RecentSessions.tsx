import React from 'react';
import { ArrowRight, Clock3 } from 'lucide-react';
import type { Session } from '../../types/session';
import { formatLocalDateCompact, formatLocalTime } from '../../utils/dateUtils';
import { formatDurationShort } from '../../utils/formatDuration';
import { truncateText } from '../../utils/statistics';
import { EmptyState } from '../common/EmptyState';
import { SubjectIcon } from '../common/SubjectIcon';

interface RecentSessionsProps {
  sessions: Session[];
  onViewAll: () => void;
  onSelectSession: (session: Session) => void;
}

export const RecentSessions: React.FC<RecentSessionsProps> = ({
  sessions,
  onViewAll,
  onSelectSession,
}) => {
  return (
    <div className="bg-[#12161E] border border-[#1E2430] rounded-xl overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#1A202B]">
        <div>
          <h2 className="text-sm font-semibold text-[#F1F3F9]">Recent Sessions</h2>
          <p className="text-xs text-[#64748B] mt-0.5">Latest 5 completed study sessions</p>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F1F3F9] transition-colors cursor-pointer"
        >
          View all
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {sessions.length === 0 ? (
        <EmptyState
          compact
          icon={<Clock3 className="w-5 h-5" />}
          title="No completed sessions yet"
          description="Start the study timer to record your first session and build momentum."
        />
      ) : (
        <div className="divide-y divide-[#1A202B]">
          {sessions.map((session) => {
            const preview = session.topic
              ? session.notes
                ? `${session.topic} — ${session.notes}`
                : session.topic
              : session.notes;

            return (
              <button
                key={session.id}
                type="button"
                onClick={() => onSelectSession(session)}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#161B25] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: `${session.subject_color}14`,
                      borderColor: `${session.subject_color}30`,
                      color: session.subject_color,
                    }}
                  >
                    <SubjectIcon name={session.subject_icon} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[#E2E8F0] truncate">
                        {session.subject_name}
                      </span>
                      <span className="text-[11px] text-[#475569] shrink-0">
                        {formatLocalDateCompact(session.start_time)} ·{' '}
                        {formatLocalTime(session.start_time)}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] truncate mt-0.5">
                      {preview ? truncateText(preview, 80) : 'No notes recorded'}
                    </p>
                  </div>
                </div>

                <span className="text-xs font-mono tabular-nums font-medium text-[#CBD5E1] bg-[#171C26] border border-[#232B3A] px-2.5 py-1 rounded-md shrink-0">
                  {formatDurationShort(session.duration_seconds)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
