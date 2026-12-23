import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { Session } from '../../types/session';
import { formatTimerHMS } from '../../utils/formatDuration';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { SubjectIcon } from '../common/SubjectIcon';

interface SessionNotesModalProps {
  open: boolean;
  session: Session | null;
  elapsedSeconds: number;
  busy: boolean;
  onSave: (notes: string, topic: string) => Promise<void>;
  onDiscard: () => Promise<void>;
  onCancel: () => Promise<void>;
}

export const SessionNotesModal: React.FC<SessionNotesModalProps> = ({
  open,
  session,
  elapsedSeconds,
  busy,
  onSave,
  onDiscard,
  onCancel,
}) => {
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  useEffect(() => {
    if (open) {
      setTopic(session?.topic ?? '');
      setNotes(session?.notes ?? '');
      setError(null);
      setConfirmingDiscard(false);
    }
  }, [open, session]);

  if (!session) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await onSave(notes, topic);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save session.');
    }
  };

  const handleDiscard = async () => {
    setError(null);
    try {
      await onDiscard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to discard session.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => void onCancel()}
      title="What did you learn today?"
      description="Save a summary of this study session to track your progress over time."
      size="md"
      closeOnBackdrop={!busy}
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300">
            {error}
          </div>
        )}

        {/* Session summary strip */}
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0D1017] border border-[#1E2430]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: `${session.subject_color}18`,
                borderColor: `${session.subject_color}38`,
                color: session.subject_color,
              }}
            >
              <SubjectIcon name={session.subject_icon} className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F1F3F9] truncate">
                {session.subject_name}
              </div>
              <div className="text-[11px] text-[#64748B]">Timer paused while editing notes</div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[10px] uppercase tracking-wider text-[#64748B]">Duration</div>
            <div className="text-sm font-mono font-semibold tabular-nums text-[#F1F3F9]">
              {formatTimerHMS(elapsedSeconds)}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="session-topic" className="block text-xs font-medium text-[#CBD5E1]">
            Topic Title <span className="text-[#64748B] font-normal">(optional)</span>
          </label>
          <input
            id="session-topic"
            type="text"
            autoFocus
            maxLength={160}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., Dynamic Programming on Trees"
            className="w-full h-10 px-3 rounded-lg bg-[#0D1017] border border-[#242C3B] focus:border-blue-500 focus:outline-none text-sm text-[#F1F3F9] placeholder-[#475569] transition-colors"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="session-notes" className="block text-xs font-medium text-[#CBD5E1]">
            Notes
          </label>
          <textarea
            id="session-notes"
            rows={5}
            maxLength={10000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Write a short summary of what you studied, problems solved, concepts learned, or tasks completed..."
            className="w-full p-3 rounded-lg bg-[#0D1017] border border-[#242C3B] focus:border-blue-500 focus:outline-none text-sm text-[#F1F3F9] placeholder-[#475569] resize-none leading-relaxed transition-colors"
          />
        </div>

        {confirmingDiscard ? (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/25 flex items-center justify-between gap-3">
            <span className="text-xs text-rose-200">
              Discard this session permanently? This cannot be undone.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmingDiscard(false)}
                disabled={busy}
              >
                Keep
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={busy}
                onClick={() => void handleDiscard()}
              >
                Discard
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#1E2430]">
            <Button
              variant="danger"
              size="sm"
              disabled={busy}
              onClick={() => setConfirmingDiscard(true)}
              icon={<Trash2 className="w-3.5 h-3.5" />}
            >
              Discard Session
            </Button>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => void onCancel()}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={busy}>
                Save Session
              </Button>
            </div>
          </div>
        )}
      </form>
    </Modal>
  );
};
