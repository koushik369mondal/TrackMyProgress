import React from 'react';
import { Clock, CalendarClock } from 'lucide-react';
import type { Subject } from '../../types/subject';
import type { Session } from '../../types/session';
import { formatTimerHMS, formatDurationShort } from '../../utils/formatDuration';
import { formatLocalTime } from '../../utils/dateUtils';
import { SubjectIcon } from '../common/SubjectIcon';
import { TimerControls } from './TimerControls';

interface StudyTimerProps {
  subjects: Subject[];
  selectedSubjectId: number | null;
  onSelectSubject: (subjectId: number) => void;
  activeSession: Session | null;
  elapsedSeconds: number;
  busy: boolean;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

export const StudyTimer: React.FC<StudyTimerProps> = ({
  subjects,
  selectedSubjectId,
  onSelectSubject,
  activeSession,
  elapsedSeconds,
  busy,
  onStart,
  onPause,
  onResume,
  onStop,
}) => {
  const status: 'idle' | 'running' | 'paused' = activeSession
    ? activeSession.status === 'running'
      ? 'running'
      : 'paused'
    : 'idle';

  const displaySubject = activeSession
    ? {
        name: activeSession.subject_name,
        color: activeSession.subject_color,
        icon: activeSession.subject_icon,
      }
    : subjects.find((s) => s.id === selectedSubjectId) ?? null;

  const accentColor = displaySubject?.color ?? '#3B82F6';

  const statusMeta = {
    idle: {
      label: 'Ready to focus',
      dot: 'bg-[#475569]',
      text: 'text-[#94A3B8]',
      border: 'border-[#232B3A]',
    },
    running: {
      label: 'Session Running',
      dot: 'bg-emerald-400 animate-pulse',
      text: 'text-emerald-400',
      border: 'border-emerald-500/30',
    },
    paused: {
      label: 'Paused',
      dot: 'bg-amber-400',
      text: 'text-amber-400',
      border: 'border-amber-500/30',
    },
  }[status];

  return (
    <div className="bg-[#12161E] border border-[#1E2430] rounded-2xl p-8 flex flex-col items-center">
      {/* Status pill */}
      <div
        className={`inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0D1017] border ${statusMeta.border} text-xs font-medium ${statusMeta.text}`}
      >
        <span className={`w-2 h-2 rounded-full ${statusMeta.dot}`} />
        <span>{statusMeta.label}</span>
      </div>

      {/* Selected subject display */}
      <div className="mt-6 flex items-center gap-3">
        {displaySubject ? (
          <>
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center border"
              style={{
                backgroundColor: `${accentColor}1A`,
                borderColor: `${accentColor}38`,
                color: accentColor,
              }}
            >
              <SubjectIcon name={displaySubject.icon} className="w-4 h-4" />
            </div>
            <span className="text-lg font-semibold text-[#F1F3F9] tracking-tight">
              {displaySubject.name}
            </span>
          </>
        ) : (
          <span className="text-sm text-[#64748B]">Select a subject below to start studying</span>
        )}
      </div>

      {/* Main HH:MM:SS display */}
      <div
        className="mt-8 mb-8 px-8 py-6 rounded-2xl bg-[#0B0D12] border border-[#1C222E] relative overflow-hidden"
        style={{
          boxShadow:
            status === 'running' ? `0 0 0 1px ${accentColor}33 inset` : undefined,
        }}
      >
        <div
          className="font-mono tabular-nums text-6xl sm:text-7xl font-semibold tracking-wider select-none"
          style={{
            color: status === 'idle' ? '#CBD5E1' : '#F8FAFC',
          }}
        >
          {formatTimerHMS(elapsedSeconds)}
        </div>
      </div>

      {/* Controls */}
      <TimerControls
        status={status}
        canStart={selectedSubjectId !== null && subjects.some((s) => s.id === selectedSubjectId)}
        busy={busy}
        onStart={onStart}
        onPause={onPause}
        onResume={onResume}
        onStop={onStop}
      />

      {/* Session metadata */}
      {activeSession && (
        <div className="mt-8 pt-5 border-t border-[#1A202B] w-full max-w-md grid grid-cols-2 gap-4 text-center">
          <div>
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#64748B]">
              <CalendarClock className="w-3.5 h-3.5" />
              <span>Started at</span>
            </div>
            <div className="mt-1 text-sm font-medium text-[#E2E8F0] tabular-nums">
              {formatLocalTime(activeSession.start_time)}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#64748B]">
              <Clock className="w-3.5 h-3.5" />
              <span>Accumulated</span>
            </div>
            <div className="mt-1 text-sm font-medium font-mono text-[#E2E8F0] tabular-nums">
              {formatDurationShort(elapsedSeconds)}
            </div>
          </div>
        </div>
      )}

      {/* Subject picker when idle */}
      {status === 'idle' && (
        <div className="mt-10 pt-6 border-t border-[#1A202B] w-full">
          <p className="text-xs font-medium text-[#64748B] text-center mb-3.5">
            Choose a subject
          </p>
          {subjects.length === 0 ? (
            <p className="text-xs text-center text-[#64748B]">
              No active subjects available. Create or restore a subject in My Subjects.
            </p>
          ) : (
            <div className="flex flex-wrap justify-center gap-2.5">
              {subjects.map((subject) => {
                const selected = selectedSubjectId === subject.id;
                return (
                  <button
                    key={subject.id}
                    type="button"
                    onClick={() => onSelectSubject(subject.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#19202D] text-[#F8FAFC]'
                        : 'bg-[#0D1017] text-[#94A3B8] border-[#1E2430] hover:border-[#2C3545] hover:text-[#E2E8F0]'
                    }`}
                    style={
                      selected
                        ? {
                            borderColor: `${subject.color}80`,
                            boxShadow: `0 0 0 1px ${subject.color}30 inset`,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: subject.color }}
                    />
                    <span>{subject.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
