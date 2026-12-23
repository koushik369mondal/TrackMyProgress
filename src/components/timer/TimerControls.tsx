import React from 'react';
import { Pause, Play, Square } from 'lucide-react';
import { Button } from '../common/Button';

interface TimerControlsProps {
  status: 'idle' | 'running' | 'paused';
  canStart: boolean;
  busy: boolean;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

export const TimerControls: React.FC<TimerControlsProps> = ({
  status,
  canStart,
  busy,
  onStart,
  onPause,
  onResume,
  onStop,
}) => {
  if (status === 'idle') {
    return (
      <div className="flex items-center justify-center">
        <Button
          variant="primary"
          size="lg"
          disabled={!canStart}
          loading={busy}
          onClick={onStart}
          icon={<Play className="w-4 h-4 fill-current" />}
          className="min-w-[180px]"
        >
          Start Studying
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-3 flex-wrap">
      {status === 'running' ? (
        <Button
          variant="secondary"
          size="lg"
          loading={busy}
          onClick={onPause}
          icon={<Pause className="w-4 h-4" />}
          className="min-w-[140px]"
        >
          Pause
        </Button>
      ) : (
        <Button
          variant="primary"
          size="lg"
          loading={busy}
          onClick={onResume}
          icon={<Play className="w-4 h-4 fill-current" />}
          className="min-w-[140px]"
        >
          Resume
        </Button>
      )}

      <Button
        variant="danger"
        size="lg"
        disabled={busy}
        onClick={onStop}
        icon={<Square className="w-3.5 h-3.5 fill-current" />}
        className="min-w-[140px]"
      >
        Stop Session
      </Button>
    </div>
  );
};
