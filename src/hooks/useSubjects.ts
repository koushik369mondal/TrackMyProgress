import { useCallback, useEffect, useState } from 'react';
import type {
  CreateSubjectPayload,
  Subject,
  UpdateSubjectPayload,
} from '../types/subject';

export function useSubjects(includeArchived = true) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const res = await window.trackMyProgress.subjects.getAll(includeArchived);
      if (res.success) {
        setSubjects(res.data);
      } else {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load subjects.');
    } finally {
      setLoading(false);
    }
  }, [includeArchived]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createSubject = useCallback(
    async (payload: CreateSubjectPayload) => {
      const res = await window.trackMyProgress.subjects.create(payload);
      if (!res.success) {
        throw new Error(res.error);
      }
      await refresh();
      return res.data;
    },
    [refresh]
  );

  const updateSubject = useCallback(
    async (id: number, payload: UpdateSubjectPayload) => {
      const res = await window.trackMyProgress.subjects.update(id, payload);
      if (!res.success) {
        throw new Error(res.error);
      }
      await refresh();
      return res.data;
    },
    [refresh]
  );

  const deleteSubject = useCallback(
    async (id: number) => {
      const res = await window.trackMyProgress.subjects.delete(id);
      if (!res.success) {
        throw new Error(res.error);
      }
      await refresh();
      return res.data;
    },
    [refresh]
  );

  const activeSubjects = subjects.filter((s) => !s.is_archived);
  const archivedSubjects = subjects.filter((s) => s.is_archived);

  return {
    subjects,
    activeSubjects,
    archivedSubjects,
    loading,
    error,
    refresh,
    createSubject,
    updateSubject,
    deleteSubject,
  };
}
