import React from 'react';
import { Archive, ArchiveRestore, Pencil, Play, Trash2 } from 'lucide-react';
import type { Subject } from '../../types/subject';
import { formatHoursDecimal } from '../../utils/formatDuration';
import { SubjectIcon } from '../common/SubjectIcon';
import { Button } from '../common/Button';

interface SubjectCardProps {
  subject: Subject;
  onStartStudying?: (subject: Subject) => void;
  onEdit?: (subject: Subject) => void;
  onArchiveToggle?: (subject: Subject) => void;
  onDelete?: (subject: Subject) => void;
  isCurrentlyActive?: boolean;
  compact?: boolean;
}

export const SubjectCard: React.FC<SubjectCardProps> = ({
  subject,
  onStartStudying,
  onEdit,
  onArchiveToggle,
  onDelete,
  isCurrentlyActive = false,
  compact = false,
}) => {
  return (
    <div
      className={`group bg-[#12161E] border rounded-xl p-5 flex flex-col justify-between transition-colors duration-150 ${
        isCurrentlyActive
          ? 'border-emerald-500/40 bg-[#131922]'
          : subject.is_archived
          ? 'border-[#1B202B] opacity-75'
          : 'border-[#1E2430] hover:border-[#2C3545]'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: `${subject.color}18`,
                borderColor: `${subject.color}38`,
                color: subject.color,
              }}
            >
              <SubjectIcon name={subject.icon} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[#F1F3F9] truncate">{subject.name}</h3>
                {subject.is_archived && (
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#1C222E] text-[#94A3B8] border border-[#2A3344] shrink-0">
                    Archived
                  </span>
                )}
                {isCurrentlyActive && (
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-400 border border-emerald-500/30 shrink-0">
                    Active
                  </span>
                )}
              </div>
              <p className="text-xs text-[#64748B] truncate mt-0.5">
                {subject.description || 'No description'}
              </p>
            </div>
          </div>

          {!compact && (onEdit || onArchiveToggle || onDelete) && (
            <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity shrink-0">
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(subject)}
                  title="Edit subject"
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#F1F3F9] hover:bg-[#1B212E] transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
              {onArchiveToggle && (
                <button
                  type="button"
                  onClick={() => onArchiveToggle(subject)}
                  title={subject.is_archived ? 'Restore subject' : 'Archive subject'}
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#F1F3F9] hover:bg-[#1B212E] transition-colors cursor-pointer"
                >
                  {subject.is_archived ? (
                    <ArchiveRestore className="w-3.5 h-3.5" />
                  ) : (
                    <Archive className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(subject)}
                  title="Delete subject"
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Color accent line & metrics */}
        <div className="mt-5 pt-4 border-t border-[#1A202B] grid grid-cols-2 gap-3">
          <div>
            <div className="text-[11px] text-[#64748B]">Total Hours</div>
            <div className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-[#E2E8F0]">
              {formatHoursDecimal(subject.total_seconds)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#64748B]">Sessions</div>
            <div className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-[#E2E8F0]">
              {subject.session_count}
            </div>
          </div>
        </div>
      </div>

      {onStartStudying && !subject.is_archived && (
        <div className="mt-4">
          <Button
            variant={isCurrentlyActive ? 'secondary' : 'secondary'}
            size="sm"
            className="w-full justify-center"
            onClick={() => onStartStudying(subject)}
            icon={<Play className="w-3.5 h-3.5 fill-current" style={{ color: subject.color }} />}
          >
            {isCurrentlyActive ? 'Open Active Timer' : 'Start Studying'}
          </Button>
        </div>
      )}
    </div>
  );
};
