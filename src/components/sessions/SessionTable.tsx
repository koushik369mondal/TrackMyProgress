import React from 'react';
import { Eye, History, Pencil, Trash2 } from 'lucide-react';
import type { Session } from '../../types/session';
import { formatLocalDate, formatLocalTime } from '../../utils/dateUtils';
import { formatTimerHMS } from '../../utils/formatDuration';
import { truncateText } from '../../utils/statistics';
import { EmptyState } from '../common/EmptyState';
import { SubjectIcon } from '../common/SubjectIcon';

interface SessionTableProps {
  sessions: Session[];
  hasFilters: boolean;
  onView: (session: Session) => void;
  onEdit: (session: Session) => void;
  onDelete: (session: Session) => void;
  onClearFilters?: () => void;
}

export const SessionTable: React.FC<SessionTableProps> = ({
  sessions,
  hasFilters,
  onView,
  onEdit,
  onDelete,
  onClearFilters,
}) => {
  if (sessions.length === 0) {
    return (
      <div className="bg-[#12161E] border border-[#1E2430] rounded-xl">
        <EmptyState
          icon={<History className="w-5 h-5" />}
          title={hasFilters ? 'No matching sessions found' : 'No study sessions recorded yet'}
          description={
            hasFilters
              ? 'Try adjusting your search keywords, subject filter, or date range.'
              : 'Your completed study sessions and notes will appear here.'
          }
          action={
            hasFilters && onClearFilters ? (
              <button
                type="button"
                onClick={onClearFilters}
                className="text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
              >
                Clear all filters
              </button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="bg-[#12161E] border border-[#1E2430] rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#1E2430] bg-[#0F131A] text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
              <th className="py-3 px-5">Subject</th>
              <th className="py-3 px-4">Topic / Notes</th>
              <th className="py-3 px-4 whitespace-nowrap">Date</th>
              <th className="py-3 px-4 whitespace-nowrap">Start Time</th>
              <th className="py-3 px-4 whitespace-nowrap">Duration</th>
              <th className="py-3 px-5 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1A202B]">
            {sessions.map((session) => (
              <tr
                key={session.id}
                onClick={() => onView(session)}
                className="hover:bg-[#161B25] transition-colors cursor-pointer group"
              >
                <td className="py-3.5 px-5 whitespace-nowrap">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center border shrink-0"
                      style={{
                        backgroundColor: `${session.subject_color}14`,
                        borderColor: `${session.subject_color}30`,
                        color: session.subject_color,
                      }}
                    >
                      <SubjectIcon name={session.subject_icon} className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-sm font-medium text-[#E2E8F0]">
                      {session.subject_name}
                    </span>
                  </div>
                </td>
                <td className="py-3.5 px-4 max-w-[340px]">
                  {session.topic || session.notes ? (
                    <div className="min-w-0">
                      {session.topic && (
                        <div className="text-xs font-medium text-[#CBD5E1] truncate">
                          {session.topic}
                        </div>
                      )}
                      {session.notes && (
                        <div className="text-xs text-[#64748B] truncate mt-0.5">
                          {truncateText(session.notes, 72)}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-[#475569] italic">No notes</span>
                  )}
                </td>
                <td className="py-3.5 px-4 text-xs text-[#94A3B8] whitespace-nowrap">
                  {formatLocalDate(session.start_time)}
                </td>
                <td className="py-3.5 px-4 text-xs text-[#94A3B8] whitespace-nowrap tabular-nums">
                  {formatLocalTime(session.start_time)}
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <span className="text-xs font-mono tabular-nums font-medium text-[#E2E8F0] bg-[#171C26] border border-[#232B3A] px-2 py-1 rounded-md">
                    {formatTimerHMS(session.duration_seconds)}
                  </span>
                </td>
                <td
                  className="py-3.5 px-5 text-right whitespace-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onView(session)}
                      title="View details"
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-[#F1F3F9] hover:bg-[#1E2532] transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(session)}
                      title="Edit notes"
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-[#F1F3F9] hover:bg-[#1E2532] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(session)}
                      title="Delete session"
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
