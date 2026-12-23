import React, { useEffect, useState } from 'react';
import {
  SUBJECT_COLORS,
  SUBJECT_ICONS,
  type CreateSubjectPayload,
  type Subject,
} from '../../types/subject';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { SubjectIcon } from '../common/SubjectIcon';

interface SubjectFormProps {
  open: boolean;
  onClose: () => void;
  editingSubject: Subject | null;
  onSubmit: (payload: CreateSubjectPayload) => Promise<void>;
}

export const SubjectForm: React.FC<SubjectFormProps> = ({
  open,
  onClose,
  editingSubject,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<string>(SUBJECT_COLORS[0].value);
  const [icon, setIcon] = useState<string>('BookOpen');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingSubject) {
      setName(editingSubject.name);
      setDescription(editingSubject.description);
      setColor(editingSubject.color);
      setIcon(editingSubject.icon);
    } else {
      setName('');
      setDescription('');
      setColor(SUBJECT_COLORS[0].value);
      setIcon('BookOpen');
    }
    setError(null);
  }, [open, editingSubject]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Subject name cannot be empty.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        name: trimmedName,
        description: description.trim(),
        color,
        icon,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save subject.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingSubject ? 'Edit Subject' : 'Add New Subject'}
      description={
        editingSubject
          ? 'Update subject details, color accent, or icon.'
          : 'Create a custom subject to organize your study sessions.'
      }
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300">
            {error}
          </div>
        )}

        {/* Preview bar */}
        <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#0D1017] border border-[#1E2430]">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: `${color}1A`,
              borderColor: `${color}40`,
              color,
            }}
          >
            <SubjectIcon name={icon} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#F1F3F9] truncate">
              {name.trim() || 'Subject Preview'}
            </div>
            <div className="text-xs text-[#64748B] truncate">
              {description.trim() || 'Category or description'}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="subject-name" className="block text-xs font-medium text-[#CBD5E1]">
            Subject Name <span className="text-rose-400">*</span>
          </label>
          <input
            id="subject-name"
            type="text"
            autoFocus
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Operating Systems, System Design"
            className="w-full h-10 px-3 rounded-lg bg-[#0D1017] border border-[#242C3B] focus:border-blue-500 focus:outline-none text-sm text-[#F1F3F9] placeholder-[#475569] transition-colors"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="subject-desc" className="block text-xs font-medium text-[#CBD5E1]">
            Category / Description
          </label>
          <input
            id="subject-desc"
            type="text"
            maxLength={240}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g., Placement Preparation, Competitive Examination"
            className="w-full h-10 px-3 rounded-lg bg-[#0D1017] border border-[#242C3B] focus:border-blue-500 focus:outline-none text-sm text-[#F1F3F9] placeholder-[#475569] transition-colors"
          />
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#CBD5E1]">Color</span>
          <div className="flex flex-wrap gap-2">
            {SUBJECT_COLORS.map((c) => {
              const selected = color.toUpperCase() === c.value.toUpperCase();
              return (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setColor(c.value)}
                  title={c.label}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-all cursor-pointer ${
                    selected
                      ? 'border-white scale-105 ring-2 ring-white/20'
                      : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#CBD5E1]">Icon</span>
          <div className="grid grid-cols-10 gap-1.5">
            {SUBJECT_ICONS.map((iconName) => {
              const selected = icon === iconName;
              return (
                <button
                  key={iconName}
                  type="button"
                  onClick={() => setIcon(iconName)}
                  title={iconName}
                  className={`h-9 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#1D2432] border-[#3B82F6] text-white'
                      : 'bg-[#0D1017] border-[#1E2430] text-[#64748B] hover:text-[#CBD5E1] hover:border-[#2C3545]'
                  }`}
                >
                  <SubjectIcon name={iconName} className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#1E2430]">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            {editingSubject ? 'Save Changes' : 'Create Subject'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
