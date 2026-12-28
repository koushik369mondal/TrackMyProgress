import { useCallback, useEffect, useRef, useState } from 'react';
import type { AutoPausedEventPayload, Session } from '../types/session';

function calculateElapsedSeconds(session: Session | null, nowMs: number): number {
  if (!session) return 0;
  const baseMs =
    typeof session.accumulated_ms === 'number' && session.accumulated_ms >= 0
      ? session.accumulated_ms
      : Math.max(0, session.duration_seconds * 1000);

  if (session.status === 'running' && session.last_resumed_at) {
    const resumedMs = Date.parse(session.last_resumed_at);
    if (!Number.isNaN(resumedMs) && nowMs > resumedMs) {
      return Math.floor((baseMs + (nowMs - resumedMs)) / 1000);
    }
  }
  return Math.floor(baseMs / 1000);
}

interface UseTimerOptions {
  onDataChanged?: () => void;
  onAutoPaused?: (payload: AutoPausedEventPayload) => void;
}

export function useTimer(options: UseTimerOptions = {}) {
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);

  const wasRunningBeforeNotesRef = useRef(false);
  const onDataChangedRef = useRef(options.onDataChanged);
  onDataChangedRef.current = options.onDataChanged;
  const onAutoPausedRef = useRef(options.onAutoPaused);
  onAutoPausedRef.current = options.onAutoPaused;

  const syncActiveSession = useCallback(async (checkRecovery = false) => {
    try {
      setError(null);
      const res = await window.trackMyProgress.sessions.getActive();
      if (res.success) {
        const sess = res.data;
        setActiveSession(sess);
        setElapsedSeconds(calculateElapsedSeconds(sess, Date.now()));
        if (checkRecovery && sess?.was_recovered) {
          setShowRecoveryModal(true);
        }
      } else {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load active timer state.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void syncActiveSession(true);
  }, [syncActiveSession]);

  // Listen for system lock/sleep/shutdown auto-pause events from the main process.
  // Freezes the displayed timer immediately and NEVER auto-resumes.
  useEffect(() => {
    const unsubscribe = window.trackMyProgress.sessions.onAutoPaused((payload) => {
      wasRunningBeforeNotesRef.current = false;
      if (payload.session) {
        setActiveSession(payload.session);
        setElapsedSeconds(calculateElapsedSeconds(payload.session, Date.now()));
      }
      onAutoPausedRef.current?.(payload);
    });
    return unsubscribe;
  }, []);

  // Timestamp-accurate ticker: polls Date.now() every 250ms only while running,
  // updating React state solely when the displayed whole second changes.
  useEffect(() => {
    if (!activeSession || activeSession.status !== 'running') {
      setElapsedSeconds(calculateElapsedSeconds(activeSession, Date.now()));
      return;
    }

    const tick = () => {
      const next = calculateElapsedSeconds(activeSession, Date.now());
      setElapsedSeconds((prev) => (prev === next ? prev : next));
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [activeSession]);

  const start = useCallback(async (subjectId: number) => {
    setBusy(true);
    setError(null);
    try {
      const res = await window.trackMyProgress.sessions.start(subjectId);
      if (!res.success) {
        throw new Error(res.error);
      }
      setActiveSession(res.data);
      setElapsedSeconds(calculateElapsedSeconds(res.data, Date.now()));
      setShowRecoveryModal(false);
      setShowNotesModal(false);
      return res.data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not start study session.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setBusy(false);
    }
  }, []);

  const pause = useCallback(async () => {
    if (!activeSession || activeSession.status !== 'running') return;
    setBusy(true);
    setError(null);
    try {
      const res = await window.trackMyProgress.sessions.pause(activeSession.id);
      if (!res.success) {
        throw new Error(res.error);
      }
      setActiveSession(res.data);
      setElapsedSeconds(calculateElapsedSeconds(res.data, Date.now()));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not pause study session.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setBusy(false);
    }
  }, [activeSession]);

  const resume = useCallback(async () => {
    if (!activeSession) return;
    setBusy(true);
    setError(null);
    try {
      const res = await window.trackMyProgress.sessions.resume(activeSession.id);
      if (!res.success) {
        throw new Error(res.error);
      }
      setActiveSession(res.data);
      setElapsedSeconds(calculateElapsedSeconds(res.data, Date.now()));
      setShowRecoveryModal(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not resume study session.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setBusy(false);
    }
  }, [activeSession]);

  // Opens the "What did you learn today?" modal, pausing the timer safely if it was running
  const requestStop = useCallback(async () => {
    if (!activeSession) return;
    setBusy(true);
    setError(null);
    try {
      if (activeSession.status === 'running') {
        wasRunningBeforeNotesRef.current = true;
        const res = await window.trackMyProgress.sessions.pause(activeSession.id);
        if (!res.success) {
          throw new Error(res.error);
        }
        setActiveSession(res.data);
        setElapsedSeconds(calculateElapsedSeconds(res.data, Date.now()));
      } else {
        wasRunningBeforeNotesRef.current = false;
      }
      setShowNotesModal(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not prepare session summary.';
      setError(msg);
    } finally {
      setBusy(false);
    }
  }, [activeSession]);

  // Cancel on Notes Modal restores the active session state without losing elapsed time
  const cancelStop = useCallback(async () => {
    setShowNotesModal(false);
    if (activeSession && wasRunningBeforeNotesRef.current && activeSession.status === 'paused') {
      wasRunningBeforeNotesRef.current = false;
      setBusy(true);
      try {
        const res = await window.trackMyProgress.sessions.resume(activeSession.id);
        if (res.success) {
          setActiveSession(res.data);
          setElapsedSeconds(calculateElapsedSeconds(res.data, Date.now()));
        } else {
          setError(res.error);
        }
      } finally {
        setBusy(false);
      }
    } else {
      wasRunningBeforeNotesRef.current = false;
    }
  }, [activeSession]);

  const saveSession = useCallback(
    async (notes: string, topic = '') => {
      if (!activeSession) return null;
      setBusy(true);
      setError(null);
      try {
        const res = await window.trackMyProgress.sessions.stop(activeSession.id, {
          notes,
          topic,
        });
        if (!res.success) {
          throw new Error(res.error);
        }
        wasRunningBeforeNotesRef.current = false;
        setShowNotesModal(false);
        setShowRecoveryModal(false);
        setActiveSession(null);
        setElapsedSeconds(0);
        onDataChangedRef.current?.();
        return res.data;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not save study session.';
        setError(msg);
        throw new Error(msg);
      } finally {
        setBusy(false);
      }
    },
    [activeSession]
  );

  const discardSession = useCallback(async () => {
    if (!activeSession) return;
    setBusy(true);
    setError(null);
    try {
      const res = await window.trackMyProgress.sessions.discard(activeSession.id);
      if (!res.success) {
        throw new Error(res.error);
      }
      wasRunningBeforeNotesRef.current = false;
      setShowNotesModal(false);
      setShowRecoveryModal(false);
      setActiveSession(null);
      setElapsedSeconds(0);
      onDataChangedRef.current?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not discard study session.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setBusy(false);
    }
  }, [activeSession]);

  return {
    activeSession,
    elapsedSeconds,
    loading,
    busy,
    error,
    showNotesModal,
    showRecoveryModal,
    clearError: () => setError(null),
    syncActiveSession,
    start,
    pause,
    resume,
    requestStop,
    cancelStop,
    saveSession,
    discardSession,
  };
}
