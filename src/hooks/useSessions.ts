import { useCallback, useEffect, useState } from 'react';
import type { Session, SessionFilters } from '../types/session';

export function useSessions(initialFilters: SessionFilters = { sortOrder: 'newest' }) {
  const [filters, setFilters] = useState<SessionFilters>(initialFilters);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    async (overrideFilters?: SessionFilters) => {
      const targetFilters = overrideFilters ?? filters;
      try {
        setError(null);
        const res = await window.trackMyProgress.sessions.getAll(targetFilters);
        if (res.success) {
          setSessions(res.data);
        } else {
          setError(res.error);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load sessions.');
      } finally {
        setLoading(false);
      }
    },
    [filters]
  );

  useEffect(() => {
    void refresh(filters);
  }, [filters, refresh]);

  const updateNotes = useCallback(
    async (id: number, notes: string, topic?: string) => {
      const res = await window.trackMyProgress.sessions.updateNotes(id, { notes, topic });
      if (!res.success) {
        throw new Error(res.error);
      }
      await refresh();
      return res.data;
    },
    [refresh]
  );

  const deleteSession = useCallback(
    async (id: number) => {
      const res = await window.trackMyProgress.sessions.delete(id);
      if (!res.success) {
        throw new Error(res.error);
      }
      await refresh();
      return res.data;
    },
    [refresh]
  );

  return {
    sessions,
    filters,
    setFilters,
    loading,
    error,
    refresh,
    updateNotes,
    deleteSession,
  };
}
