import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Play,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import type { Session } from './types/session';
import type { CreateSubjectPayload, Subject } from './types/subject';
import { useSubjects } from './hooks/useSubjects';
import { useTimer } from './hooks/useTimer';
import { useUpdater } from './hooks/useUpdater';
import { formatLocalDateTime } from './utils/dateUtils';
import { formatTimerHMS } from './utils/formatDuration';
import { MainLayout } from './components/layout/MainLayout';
import type { NavPage } from './components/layout/Sidebar';
import { SessionNotesModal } from './components/timer/SessionNotesModal';
import { SessionDetails } from './components/sessions/SessionDetails';
import { Modal } from './components/common/Modal';
import { Button } from './components/common/Button';
import { SubjectIcon } from './components/common/SubjectIcon';
import { Dashboard } from './pages/Dashboard';
import { Subjects } from './pages/Subjects';
import { Timer } from './pages/Timer';
import { History } from './pages/History';
import { Activity } from './pages/Activity';
import { Settings } from './pages/Settings';

const PAGE_META: Record<NavPage, { title: string; subtitle: string }> = {
  dashboard: { title: 'Dashboard', subtitle: 'Track Your Time. Measure Your Progress.' },
  subjects: { title: 'My Subjects', subtitle: 'Manage your learning areas and categories' },
  timer: { title: 'Study Timer', subtitle: 'Focused per-subject stopwatch' },
  history: { title: 'Session History', subtitle: 'Review, filter, and edit past sessions' },
  activity: {
    title: 'Activity Tracking',
    subtitle: 'Local desktop, browser & productivity insights',
  },
  settings: { title: 'Settings', subtitle: 'Local storage, backups, and data export' },
};

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error';
}

export const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<NavPage>('dashboard');
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [appVersion, setAppVersion] = useState('1.0.0');
  const [activityActive, setActivityActive] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [quickDetailSession, setQuickDetailSession] = useState<Session | null>(null);

  const notify = useCallback(
    (message: string, type: 'success' | 'error' = 'success', durationMs = 3600) => {
      const id = Date.now();
      setToast({ id, message, type });
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, durationMs);
    },
    []
  );

  const bumpRefresh = useCallback(() => {
    setRefreshToken((n) => n + 1);
  }, []);

  const {
    subjects,
    activeSubjects,
    loading: subjectsLoading,
    refresh: refreshSubjects,
    createSubject,
    updateSubject,
    deleteSubject,
  } = useSubjects(true);

  const timer = useTimer({
    onDataChanged: () => {
      bumpRefresh();
      void refreshSubjects();
    },
    onAutoPaused: (payload) => {
      if (payload.message) {
        notify(payload.message, 'success', 10000);
      }
    },
  });

  const updater = useUpdater({
    onNotify: notify,
  });

  useEffect(() => {
    void window.trackMyProgress.settings.getInfo().then((res) => {
      if (res.success) {
        setAppVersion(res.data.version);
      }
    });
    void window.trackMyProgress.activity.getStatus().then((res) => {
      if (res.success) {
        setActivityActive(
          res.data.trackingEnabled && !res.data.paused && !res.data.isSleeping
        );
      }
    });
    const unsubActivity = window.trackMyProgress.activity.onStatusChange((st) => {
      setActivityActive(st.trackingEnabled && !st.paused && !st.isSleeping);
    });
    return unsubActivity;
  }, []);

  // Re-sync subjects whenever global data changes (backup import, reset, etc.)
  useEffect(() => {
    if (refreshToken > 0) {
      void refreshSubjects();
    }
  }, [refreshToken, refreshSubjects]);

  // Surface timer errors cleanly
  useEffect(() => {
    if (timer.error) {
      notify(timer.error, 'error');
      timer.clearError();
    }
  }, [timer.error, timer, notify]);

  const handleGlobalDataChanged = useCallback(() => {
    bumpRefresh();
    void refreshSubjects();
    void timer.syncActiveSession(false);
  }, [bumpRefresh, refreshSubjects, timer]);

  const handleStartSubjectStudy = async (subject: Subject) => {
    setSelectedSubjectId(subject.id);
    setCurrentPage('timer');
    if (timer.activeSession) {
      if (timer.activeSession.subject_id !== subject.id) {
        notify(
          `A session for "${timer.activeSession.subject_name}" is already active. Stop or discard it first.`,
          'error'
        );
      }
      return;
    }
    try {
      await timer.start(subject.id);
      notify(`Started studying ${subject.name}.`);
    } catch {
      // Handled by timer error toast
    }
  };

  const handleCreateSubject = async (payload: CreateSubjectPayload) => {
    await createSubject(payload);
    bumpRefresh();
    notify(`Created subject "${payload.name}".`);
  };

  const handleUpdateSubject = async (
    id: number,
    payload: CreateSubjectPayload & { is_archived?: boolean }
  ) => {
    await updateSubject(id, payload);
    bumpRefresh();
    notify(`Updated "${payload.name}".`);
  };

  const handleArchiveToggle = async (subject: Subject) => {
    try {
      await updateSubject(subject.id, { is_archived: !subject.is_archived });
      bumpRefresh();
      notify(
        subject.is_archived
          ? `Restored "${subject.name}".`
          : `Archived "${subject.name}".`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update subject.', 'error');
    }
  };

  const handleDeleteSubject = async (subject: Subject) => {
    try {
      const res = await deleteSubject(subject.id);
      if (selectedSubjectId === subject.id) {
        setSelectedSubjectId(null);
      }
      bumpRefresh();
      notify(
        res.deletedSessions > 0
          ? `Deleted "${subject.name}" and ${res.deletedSessions} session(s).`
          : `Deleted "${subject.name}".`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete subject.', 'error');
    }
  };

  const handleSaveSessionNotes = async (notes: string, topic: string) => {
    const saved = await timer.saveSession(notes, topic);
    if (saved) {
      notify(`Session saved (${formatTimerHMS(saved.duration_seconds)}).`);
    }
  };

  const handleDiscardSession = async () => {
    await timer.discardSession();
    notify('Unfinished session discarded.');
  };

  const handleQuickDetailSaveNotes = async (id: number, notes: string, topic: string) => {
    const res = await window.trackMyProgress.sessions.updateNotes(id, { notes, topic });
    if (!res.success) {
      throw new Error(res.error);
    }
    setQuickDetailSession(res.data);
    bumpRefresh();
    notify('Session notes updated.');
  };

  const handleQuickDetailDelete = async (session: Session) => {
    const res = await window.trackMyProgress.sessions.delete(session.id);
    if (!res.success) {
      notify(res.error, 'error');
      return;
    }
    setQuickDetailSession(null);
    bumpRefresh();
    notify('Session deleted.');
  };

  const meta = PAGE_META[currentPage];

  return (
    <>
      <MainLayout
        currentPage={currentPage}
        pageTitle={meta.title}
        pageSubtitle={meta.subtitle}
        onNavigate={setCurrentPage}
        activeSession={timer.activeSession}
        elapsedSeconds={timer.elapsedSeconds}
        appVersion={appVersion}
        activityActive={activityActive}
        onQuickStart={() => setCurrentPage('timer')}
      >
        {currentPage === 'dashboard' && (
          <Dashboard
            refreshToken={refreshToken}
            activeSubjects={activeSubjects}
            activeSessionSubjectId={timer.activeSession?.subject_id ?? null}
            onStartStudying={(s) => void handleStartSubjectStudy(s)}
            onNavigateSubjects={() => setCurrentPage('subjects')}
            onNavigateHistory={() => setCurrentPage('history')}
            onSelectSession={(sess) => setQuickDetailSession(sess)}
          />
        )}

        {currentPage === 'subjects' && (
          <Subjects
            activeSubjects={activeSubjects}
            archivedSubjects={subjects.filter((s) => s.is_archived)}
            loading={subjectsLoading}
            activeSessionSubjectId={timer.activeSession?.subject_id ?? null}
            onCreate={handleCreateSubject}
            onUpdate={handleUpdateSubject}
            onArchiveToggle={handleArchiveToggle}
            onDelete={handleDeleteSubject}
            onStartStudying={(s) => void handleStartSubjectStudy(s)}
          />
        )}

        {currentPage === 'timer' && (
          <Timer
            activeSubjects={activeSubjects}
            selectedSubjectId={selectedSubjectId}
            onSelectSubject={setSelectedSubjectId}
            activeSession={timer.activeSession}
            elapsedSeconds={timer.elapsedSeconds}
            busy={timer.busy}
            onStart={async (subjectId) => {
              const sess = await timer.start(subjectId);
              if (sess) notify(`Started studying ${sess.subject_name}.`);
            }}
            onPause={timer.pause}
            onResume={timer.resume}
            onStop={timer.requestStop}
          />
        )}

        {currentPage === 'history' && (
          <History
            subjects={subjects}
            refreshToken={refreshToken}
            onDataChanged={bumpRefresh}
            onNotify={notify}
          />
        )}

        {currentPage === 'activity' && (
          <Activity onNotify={notify} onStatusSync={setActivityActive} />
        )}

        {currentPage === 'settings' && (
          <Settings
            refreshToken={refreshToken}
            updateState={updater.state}
            onCheckUpdates={async () => {
              await updater.checkForUpdates();
            }}
            onDownloadUpdate={async () => {
              await updater.downloadUpdate();
            }}
            onInstallUpdate={async () => {
              await updater.installAndRestart(false);
            }}
            onDataChanged={handleGlobalDataChanged}
            onNotify={notify}
          />
        )}
      </MainLayout>

      {/* Subtle global update notification when a new release is available or ready */}
      {updater.showBanner && !toast && (
        <div className="fixed bottom-5 right-5 z-[55] animate-toast-in">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#121826] border border-blue-500/35 shadow-2xl text-xs max-w-md">
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-[#F1F3F9]">
                {updater.state.status === 'downloaded'
                  ? `Update v${updater.state.availableVersion} Ready`
                  : `Update v${updater.state.availableVersion} Available`}
              </div>
              <div className="text-[11px] text-[#94A3B8] mt-0.5">
                {updater.state.status === 'downloaded'
                  ? 'Restart to install. Your study data is safe.'
                  : 'Download from Settings whenever you are ready.'}
              </div>
            </div>
            {updater.state.status === 'downloaded' ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => void updater.installAndRestart(false)}
                icon={<RotateCw className="w-3.5 h-3.5" />}
              >
                Install
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setCurrentPage('settings');
                  void updater.downloadUpdate();
                }}
                icon={<Download className="w-3.5 h-3.5" />}
              >
                Download
              </Button>
            )}
            <button
              type="button"
              onClick={updater.dismissBanner}
              className="text-[#64748B] hover:text-white cursor-pointer"
              aria-label="Dismiss update notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Active study session warning before installing update */}
      <Modal
        open={Boolean(updater.pendingInstallConfirm)}
        onClose={updater.cancelInstallConfirm}
        title="Active Study Session in Progress"
        description="TrackMyProgress will never interrupt your study session without confirmation."
        size="sm"
      >
        {updater.pendingInstallConfirm && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-100 leading-relaxed">
                You currently have a{' '}
                <span className="font-semibold text-white">
                  {updater.pendingInstallConfirm.status}
                </span>{' '}
                session for{' '}
                <span className="font-semibold text-white">
                  {updater.pendingInstallConfirm.subject_name}
                </span>{' '}
                (
                <span className="font-mono tabular-nums">
                  {formatTimerHMS(timer.activeSession ? timer.elapsedSeconds : updater.pendingInstallConfirm.elapsed_seconds)}
                </span>
                ). Installing the update will safely pause this session, save your SQLite database,
                and restart the app. You will be prompted to resume it right after updating.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#1E2430]">
              <Button variant="ghost" onClick={updater.cancelInstallConfirm}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => void updater.installAndRestart(true)}
                icon={<RotateCw className="w-3.5 h-3.5" />}
              >
                Pause, Install & Restart
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Post-stop session notes modal */}
      <SessionNotesModal
        open={timer.showNotesModal}
        session={timer.activeSession}
        elapsedSeconds={timer.elapsedSeconds}
        busy={timer.busy}
        onSave={handleSaveSessionNotes}
        onDiscard={handleDiscardSession}
        onCancel={timer.cancelStop}
      />

      {/* Quick session details modal from Dashboard Recent Sessions */}
      <SessionDetails
        session={quickDetailSession}
        onClose={() => setQuickDetailSession(null)}
        onSaveNotes={handleQuickDetailSaveNotes}
        onDelete={(s) => void handleQuickDetailDelete(s)}
      />

      {/* Unexpected restart / unfinished session recovery modal */}
      <Modal
        open={timer.showRecoveryModal && Boolean(timer.activeSession)}
        onClose={() => undefined}
        hideCloseButton
        closeOnBackdrop={false}
        title="Unfinished Study Session Found"
        description="TrackMyProgress recovered an unfinished session from your previous run."
        size="sm"
      >
        {timer.activeSession && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#0D1017] border border-[#1E2430] space-y-3">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
                  style={{
                    backgroundColor: `${timer.activeSession.subject_color}1A`,
                    borderColor: `${timer.activeSession.subject_color}38`,
                    color: timer.activeSession.subject_color,
                  }}
                >
                  <SubjectIcon name={timer.activeSession.subject_icon} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F1F3F9] truncate">
                    {timer.activeSession.subject_name}
                  </div>
                  <div className="text-xs text-[#64748B]">
                    Started {formatLocalDateTime(timer.activeSession.start_time)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#1A202B]">
                <span className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
                  <Clock className="w-3.5 h-3.5" />
                  Recorded Study Time
                </span>
                <span className="font-mono font-semibold tabular-nums text-base text-[#F1F3F9]">
                  {formatTimerHMS(timer.elapsedSeconds)}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#94A3B8] leading-relaxed">
              The timer is currently paused so time while the app was closed is not counted. Would
              you like to resume this session or discard it?
            </p>

            <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-[#1E2430]">
              <Button
                variant="danger"
                size="sm"
                loading={timer.busy}
                onClick={() => void handleDiscardSession()}
                icon={<Trash2 className="w-3.5 h-3.5" />}
              >
                Discard
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={timer.busy}
                onClick={() => {
                  void timer.resume().then(() => {
                    setCurrentPage('timer');
                    notify('Session resumed.');
                  });
                }}
                icon={<Play className="w-3.5 h-3.5 fill-current" />}
              >
                Resume Session
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-[60] animate-toast-in">
          <div
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border shadow-2xl text-xs font-medium ${
              toast.type === 'error'
                ? 'bg-[#1D1216] border-rose-500/35 text-rose-200'
                : 'bg-[#12191E] border-emerald-500/30 text-emerald-100'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-1 text-[#64748B] hover:text-white cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
