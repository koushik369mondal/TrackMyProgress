import React from 'react';
import { BookMarked, Plus } from 'lucide-react';
import type { Subject } from '../../types/subject';
import { SubjectCard } from './SubjectCard';
import { EmptyState } from '../common/EmptyState';
import { Button } from '../common/Button';

interface SubjectListProps {
  subjects: Subject[];
  activeSessionSubjectId?: number | null;
  emptyTitle?: string;
  emptyDescription?: string;
  onAddNew?: () => void;
  onStartStudying?: (subject: Subject) => void;
  onEdit?: (subject: Subject) => void;
  onArchiveToggle?: (subject: Subject) => void;
  onDelete?: (subject: Subject) => void;
  compact?: boolean;
}

export const SubjectList: React.FC<SubjectListProps> = ({
  subjects,
  activeSessionSubjectId,
  emptyTitle = 'No subjects yet',
  emptyDescription = 'Add your first study subject to begin tracking focused hours.',
  onAddNew,
  onStartStudying,
  onEdit,
  onArchiveToggle,
  onDelete,
  compact = false,
}) => {
  if (subjects.length === 0) {
    return (
      <div className="bg-[#12161E] border border-[#1E2430] rounded-xl">
        <EmptyState
          icon={<BookMarked className="w-5 h-5" />}
          title={emptyTitle}
          description={emptyDescription}
          action={
            onAddNew ? (
              <Button
                variant="primary"
                size="sm"
                onClick={onAddNew}
                icon={<Plus className="w-3.5 h-3.5" />}
              >
                Add Subject
              </Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {subjects.map((subject) => (
        <SubjectCard
          key={subject.id}
          subject={subject}
          isCurrentlyActive={activeSessionSubjectId === subject.id}
          onStartStudying={onStartStudying}
          onEdit={onEdit}
          onArchiveToggle={onArchiveToggle}
          onDelete={onDelete}
          compact={compact}
        />
      ))}
    </div>
  );
};
