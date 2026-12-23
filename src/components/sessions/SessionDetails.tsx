import React, { useEffect, useState } from 'react';
import { Calendar, Clock, Pencil, Trash2 } from 'lucide-react';
import type { Session } from '../../types/session';
import { formatLocalDateTime } from '../../utils/dateUtils';
import { formatTimerHMS } from '../../utils/formatDuration';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { SubjectIcon } from '../common/SubjectIcon';

interface SessionDetailsProps {
  session: Session | null;
  initialEditMode?: boolean;
  onClose: () => void;
  onSaveNotes: (id: number, notes: string, topic: string) => Promise<void>;
  onDelete: (session: Session) => void;
}

export const SessionDetails: React.FC<SessionDetailsProps> = ({
  session,
  initialEditMode = false,
  onClose,
  onSaveNotes,
  onDelete,
}) => {
  const [editing, setEditing] = useState(initialEditMode);
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session) {
      setTopic(session.topic);
      setNotes(session.notes);
      setEditing(initialEditMode);
      setError(null);
    }
  }, [session, initialEditMode]);

  if (!session) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSaveNotes(session.id, notes, topic);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update session notes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(session)}
      onClose={onClose}
      title="Session Details"
      description={`Session #${session.id} · ${session.subject_name}`}
      size="md"
    >
      <div className="space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300">
            {error}
          </div>
        )}

        {/* Header summary */}
        <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[#0D1017] border border-[#1E2430]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: `${session.subject_color}1A`,
                borderColor: `${session.subject_color}38`,
                color: session.subject_color,
              }}
            >
              <SubjectIcon name={session.subject_icon} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F1F3F9] truncate">
                {session.subject_name}
              </div>
              <div className="text-xs text-[#64748B] capitalize">{session.status}</div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[10px] uppercase tracking-wider text-[#64748B]">Duration</div>
            <div className="text-lg font-mono font-semibold tabular-nums text-[#F1F3F9]">
              {formatTimerHMS(session.duration_seconds)}
            </div>
          </div>
        </div>

        {/* Timestamps */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[#0D1017] border border-[#1A202B]">
            <div className="flex items-center gap-1.5 text-[#64748B]">
              <Calendar className="w-3.5 h-3.5" />
              <span>Started</span>
            </div>
            <div className="mt-1 text-[#CBD5E1] font-medium tabular-nums">
              {formatLocalDateTime(session.start_time)}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#0D1017] border border-[#1A202B]">
            <div className="flex items-center gap-1.5 text-[#64748B]">
              <Clock className="w-3.5 h-3.5" />
              <span>Completed</span>
            </div>
            <div className="mt-1 text-[#CBD5E1] font-medium tabular-nums">
              {formatLocalDateTime(session.end_time)}
            </div>
          </div>
        </div>

        {editing ? (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="detail-topic" className="block text-xs font-medium text-[#CBD5E1]">
                Topic Title
              </label>
              <input
                id="detail-topic"
                type="text"
                maxLength={160}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Optional topic title"
                className="w-full h-10 px-3 rounded-lg bg-[#0D1017] border border-[#242C3B] focus:border-blue-500 focus:outline-none text-sm text-[#F1F3F9] placeholder-[#475569]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="detail-notes" className="block text-xs font-medium text-[#CBD5E1]">
                Notes
              </label>
              <textarea
                id="detail-notes"
                rows={5}
                maxLength={10000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Write a summary of what you learned..."
                className="w-full p-3 rounded-lg bg-[#0D1017] border border-[#242C3B] focus:border-blue-500 focus:outline-none text-sm text-[#F1F3F9] placeholder-[#475569] resize-none leading-relaxed"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E2430]">
              <Button
                variant="ghost"
                disabled={saving}
                onClick={() => {
                  setTopic(session.topic);
                  setNotes(session.notes);
                  setEditing(false);
                }}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                Save Notes
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#64748B]">Topic</div>
              <div className="text-sm text-[#E2E8F0]">
                {session.topic || <span className="text-[#475569] italic">No topic title</span>}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-[#64748B]">Session Notes</div>
              <div className="p-3.5 rounded-lg bg-[#0D1017] border border-[#1A202B] text-sm text-[#CBD5E1] whitespace-pre-wrap leading-relaxed min-h-[84px]">
                {session.notes || (
                  <span className="text-[#475569] italic">
                    No notes were recorded for this session.
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#1E2430]">
              <Button
                variant="danger"
                size="sm"
                onClick={() => onDelete(session)}
                icon={<Trash2 className="w-3.5 h-3.5" />}
              >
                Delete
              </Button>

              <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={onClose}>
                  Close
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setEditing(true)}
                  icon={<Pencil className="w-3.5 h-3.5" />}
                >
                  Edit Notes
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
