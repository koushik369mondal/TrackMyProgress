import React, { useMemo, useState } from 'react';
import { AlertTriangle, Clock, History as HistoryIcon, Timer as TimerIcon } from 'lucide-react';
import type { Session } from '../types/session';
import type { Subject } from '../types/subject';
import { useSessions } from '../hooks/useSessions';
import { formatDurationShort, formatHoursDecimal } from '../utils/formatDuration';
import { computeHistorySummary } from '../utils/statistics';
import { SessionFilters } from '../components/sessions/SessionFilters';
import { SessionTable } from '../components/sessions/SessionTable';
import { SessionDetails } from '../components/sessions/SessionDetails';
import { Modal } from '../components/common/Modal';
import { Button } from '../components/common/Button';
import { Loading } from '../components/common/Loading';

interface HistoryProps {
  subjects: Subject[];
  refreshToken: number;
  onDataChanged: () => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export const History: React.FC<HistoryProps> = ({
  subjects,
  refreshToken,
  onDataChanged,
  onNotify,
}) => {
  const { sessions, filters, setFilters, loading, error, refresh, updateNotes, deleteSession } =
    useSessions({ sortOrder: 'newest' });

  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [deletingSession, setDeletingSession] = useState<Session | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Sync when global data changes (e.g. session completed or backup imported)
  React.useEffect(() => {
    void refresh();
  }, [refreshToken, refresh]);

  const summary = useMemo(() => computeHistorySummary(sessions), [sessions]);

  const hasFilters = Boolean(
    filters.search || filters.subjectId || filters.dateFrom || filters.dateTo
  );

  const handleResetFilters = () => {
    setFilters({ sortOrder: 'newest' });
  };

  const handleSaveNotes = async (id: number, notes: string, topic: string) => {
    const updated = await updateNotes(id, notes, topic);
    setSelectedSession(updated);
    onDataChanged();
    onNotify('Session notes updated.');
  };

  const handleConfirmDelete = async () => {
    if (!deletingSession) return;
    setDeleteBusy(true);
    try {
      await deleteSession(deletingSession.id);
      if (selectedSession?.id === deletingSession.id) {
        setSelectedSession(null);
      }
      setDeletingSession(null);
      onDataChanged();
      onNotify('Session deleted.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete session.', 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filters */}
      <SessionFilters
        filters={filters}
        subjects={subjects}
        onChange={setFilters}
        onReset={handleResetFilters}
      />

      {/* Summary metrics bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#12161E] border border-[#1E2430] rounded-xl px-5 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-[#64748B]">Total Sessions</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-[#F1F3F9]">
              {summary.totalSessions}
            </div>
          </div>
          <HistoryIcon className="w-4 h-4 text-[#64748B]" />
        </div>

        <div className="bg-[#12161E] border border-[#1E2430] rounded-xl px-5 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-[#64748B]">Total Hours</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#F1F3F9]">
              {formatHoursDecimal(summary.totalSeconds)}
            </div>
          </div>
          <Clock className="w-4 h-4 text-[#64748B]" />
        </div>

        <div className="bg-[#12161E] border border-[#1E2430] rounded-xl px-5 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-[#64748B]">Average Session</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#F1F3F9]">
              {formatDurationShort(summary.averageSeconds)}
            </div>
          </div>
          <TimerIcon className="w-4 h-4 text-[#64748B]" />
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <Loading label="Loading session history…" />
      ) : (
        <SessionTable
          sessions={sessions}
          hasFilters={hasFilters}
          onView={(s) => {
            setEditMode(false);
            setSelectedSession(s);
          }}
          onEdit={(s) => {
            setEditMode(true);
            setSelectedSession(s);
          }}
          onDelete={(s) => setDeletingSession(s)}
          onClearFilters={handleResetFilters}
        />
      )}

      {/* Session Details / Edit Notes Modal */}
      <SessionDetails
        session={selectedSession}
        initialEditMode={editMode}
        onClose={() => setSelectedSession(null)}
        onSaveNotes={handleSaveNotes}
        onDelete={(s) => {
          setDeletingSession(s);
        }}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingSession)}
        onClose={() => !deleteBusy && setDeletingSession(null)}
        title="Delete Study Session?"
        size="sm"
        closeOnBackdrop={!deleteBusy}
      >
        {deletingSession && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-100 leading-relaxed">
                Are you sure you want to permanently delete this{' '}
                <span className="font-semibold text-white">
                  {formatDurationShort(deletingSession.duration_seconds)}
                </span>{' '}
                session for{' '}
                <span className="font-semibold text-white">{deletingSession.subject_name}</span>?
                This cannot be undone.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#1E2430]">
              <Button
                variant="ghost"
                disabled={deleteBusy}
                onClick={() => setDeletingSession(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={deleteBusy}
                onClick={() => void handleConfirmDelete()}
              >
                Delete Session
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
