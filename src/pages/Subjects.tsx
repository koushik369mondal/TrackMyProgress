import React, { useState } from 'react';
import { AlertTriangle, Archive, Plus } from 'lucide-react';
import type { CreateSubjectPayload, Subject } from '../types/subject';
import { SubjectList } from '../components/subjects/SubjectList';
import { SubjectForm } from '../components/subjects/SubjectForm';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { Loading } from '../components/common/Loading';

interface SubjectsProps {
  activeSubjects: Subject[];
  archivedSubjects: Subject[];
  loading: boolean;
  activeSessionSubjectId: number | null;
  onCreate: (payload: CreateSubjectPayload) => Promise<void>;
  onUpdate: (id: number, payload: CreateSubjectPayload & { is_archived?: boolean }) => Promise<void>;
  onArchiveToggle: (subject: Subject) => Promise<void>;
  onDelete: (subject: Subject) => Promise<void>;
  onStartStudying: (subject: Subject) => void;
}

export const Subjects: React.FC<SubjectsProps> = ({
  activeSubjects,
  archivedSubjects,
  loading,
  activeSessionSubjectId,
  onCreate,
  onUpdate,
  onArchiveToggle,
  onDelete,
  onStartStudying,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [showArchived, setShowArchived] = useState(true);

  if (loading) {
    return <Loading label="Loading subjects…" />;
  }

  const handleOpenAdd = () => {
    setEditingSubject(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (subject: Subject) => {
    setEditingSubject(subject);
    setFormOpen(true);
  };

  const handleFormSubmit = async (payload: CreateSubjectPayload) => {
    if (editingSubject) {
      await onUpdate(editingSubject.id, payload);
    } else {
      await onCreate(payload);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingSubject) return;
    setDeleteBusy(true);
    try {
      await onDelete(deletingSubject);
      setDeletingSubject(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#64748B]">
            {activeSubjects.length} active {activeSubjects.length === 1 ? 'subject' : 'subjects'}
            {archivedSubjects.length > 0 ? ` · ${archivedSubjects.length} archived` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {archivedSubjects.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowArchived((prev) => !prev)}
              icon={<Archive className="w-3.5 h-3.5" />}
            >
              {showArchived ? 'Hide Archived' : `Show Archived (${archivedSubjects.length})`}
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenAdd}
            icon={<Plus className="w-3.5 h-3.5" />}
          >
            Add Subject
          </Button>
        </div>
      </div>

      {/* Active subjects grid */}
      <SubjectList
        subjects={activeSubjects}
        activeSessionSubjectId={activeSessionSubjectId}
        onAddNew={handleOpenAdd}
        onStartStudying={onStartStudying}
        onEdit={handleOpenEdit}
        onArchiveToggle={(s) => void onArchiveToggle(s)}
        onDelete={(s) => setDeletingSubject(s)}
        emptyTitle="No active subjects"
        emptyDescription="Create a subject to start organizing and timing your study sessions."
      />

      {/* Archived section */}
      {showArchived && archivedSubjects.length > 0 && (
        <section className="space-y-3.5 pt-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
            <Archive className="w-3.5 h-3.5" />
            <span>Archived Subjects ({archivedSubjects.length})</span>
            <span className="text-[#475569]">
              — Historical sessions remain preserved in Session History
            </span>
          </div>
          <SubjectList
            subjects={archivedSubjects}
            onEdit={handleOpenEdit}
            onArchiveToggle={(s) => void onArchiveToggle(s)}
            onDelete={(s) => setDeletingSubject(s)}
          />
        </section>
      )}

      {/* Add / Edit modal */}
      <SubjectForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingSubject={editingSubject}
        onSubmit={handleFormSubmit}
      />

      {/* Delete confirmation modal */}
      <Modal
        open={Boolean(deletingSubject)}
        onClose={() => !deleteBusy && setDeletingSubject(null)}
        title="Delete Subject?"
        size="sm"
        closeOnBackdrop={!deleteBusy}
      >
        {deletingSubject && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-100 leading-relaxed">
                You are about to delete{' '}
                <span className="font-semibold text-white">{deletingSubject.name}</span>.
                {deletingSubject.session_count > 0 ? (
                  <>
                    {' '}
                    This will permanently remove this subject and{' '}
                    <span className="font-semibold text-white">
                      all {deletingSubject.session_count} associated study{' '}
                      {deletingSubject.session_count === 1 ? 'session' : 'sessions'}
                    </span>
                    .
                  </>
                ) : (
                  ' This subject has no recorded study sessions.'
                )}
              </div>
            </div>

            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Tip: If you want to keep your study history, cancel and{' '}
              <span className="text-[#CBD5E1] font-medium">archive</span> this subject instead.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#1E2430]">
              <Button
                variant="ghost"
                disabled={deleteBusy}
                onClick={() => setDeletingSubject(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={deleteBusy}
                onClick={() => void handleConfirmDelete()}
              >
                {deletingSubject.session_count > 0
                  ? 'Delete Subject & All Sessions'
                  : 'Delete Subject'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
