import React, { useEffect, useState } from 'react';
import { Clock3, Layers, Sparkles } from 'lucide-react';
import type { Subject } from '../types/subject';
import type { Session } from '../types/session';
import { formatDurationShort, formatHoursDecimal } from '../utils/formatDuration';
import { StudyTimer } from '../components/timer/StudyTimer';
import { SubjectIcon } from '../components/common/SubjectIcon';

interface TimerProps {
  activeSubjects: Subject[];
  selectedSubjectId: number | null;
  onSelectSubject: (id: number) => void;
  activeSession: Session | null;
  elapsedSeconds: number;
  busy: boolean;
  onStart: (subjectId: number) => Promise<void>;
  onPause: () => Promise<void>;
  onResume: () => Promise<void>;
  onStop: () => Promise<void>;
}

export const Timer: React.FC<TimerProps> = ({
  activeSubjects,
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
  const [recentForSubject, setRecentForSubject] = useState<Session[]>([]);

  // Ensure a valid default subject is picked when idle
  useEffect(() => {
    if (activeSession) {
      if (selectedSubjectId !== activeSession.subject_id) {
        onSelectSubject(activeSession.subject_id);
      }
      return;
    }
    if (
      activeSubjects.length > 0 &&
      (selectedSubjectId === null || !activeSubjects.some((s) => s.id === selectedSubjectId))
    ) {
      onSelectSubject(activeSubjects[0].id);
    }
  }, [activeSession, activeSubjects, selectedSubjectId, onSelectSubject]);

  const focusedSubjectId = activeSession ? activeSession.subject_id : selectedSubjectId;
  const focusedSubject = activeSubjects.find((s) => s.id === focusedSubjectId) ?? null;

  useEffect(() => {
    if (!focusedSubjectId) {
      setRecentForSubject([]);
      return;
    }
    let cancelled = false;
    void window.trackMyProgress.sessions
      .getAll({ subjectId: focusedSubjectId, sortOrder: 'newest' })
      .then((res) => {
        if (!cancelled && res.success) {
          setRecentForSubject(res.data.slice(0, 3));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [focusedSubjectId, activeSession]);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <StudyTimer
        subjects={activeSubjects}
        selectedSubjectId={selectedSubjectId}
        onSelectSubject={onSelectSubject}
        activeSession={activeSession}
        elapsedSeconds={elapsedSeconds}
        busy={busy}
        onStart={() => {
          if (selectedSubjectId !== null) {
            void onStart(selectedSubjectId);
          }
        }}
        onPause={() => void onPause()}
        onResume={() => void onResume()}
        onStop={() => void onStop()}
      />

      {/* Focused subject context */}
      {focusedSubject && (
        <div className="bg-[#12161E] border border-[#1E2430] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center border shrink-0"
                style={{
                  backgroundColor: `${focusedSubject.color}14`,
                  borderColor: `${focusedSubject.color}30`,
                  color: focusedSubject.color,
                }}
              >
                <SubjectIcon name={focusedSubject.icon} className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#E2E8F0] truncate">
                  {focusedSubject.name}
                </div>
                <div className="text-xs text-[#64748B] truncate">
                  {focusedSubject.description || 'Study subject'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-5 shrink-0 text-right">
              <div>
                <div className="flex items-center gap-1 text-[11px] text-[#64748B] justify-end">
                  <Clock3 className="w-3 h-3" />
                  <span>Total</span>
                </div>
                <div className="text-xs font-mono font-semibold tabular-nums text-[#E2E8F0] mt-0.5">
                  {formatHoursDecimal(focusedSubject.total_seconds)}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-[11px] text-[#64748B] justify-end">
                  <Layers className="w-3 h-3" />
                  <span>Sessions</span>
                </div>
                <div className="text-xs font-mono font-semibold tabular-nums text-[#E2E8F0] mt-0.5">
                  {focusedSubject.session_count}
                </div>
              </div>
            </div>
          </div>

          {recentForSubject.length > 0 && (
            <div className="pt-3 border-t border-[#1A202B] space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
                <Sparkles className="w-3 h-3" />
                <span>Previous focus on {focusedSubject.name}</span>
              </div>
              <div className="space-y-1.5">
                {recentForSubject.map((sess) => (
                  <div
                    key={sess.id}
                    className="flex items-center justify-between gap-3 text-xs px-3 py-2 rounded-lg bg-[#0D1017] border border-[#1A202B]"
                  >
                    <span className="text-[#94A3B8] truncate">
                      {sess.topic || sess.notes || 'Completed session'}
                    </span>
                    <span className="font-mono tabular-nums text-[#CBD5E1] shrink-0">
                      {formatDurationShort(sess.duration_seconds)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Reliability note */}
      <p className="text-[11px] text-center text-[#475569]">
        Timestamp-based precision · Saved automatically in local SQLite · Paused time is never
        counted
      </p>
    </div>
  );
};
