export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error';

export interface UpdateProgress {
  percent: number;
  bytesPerSecond: number;
  transferred: number;
  total: number;
}

export interface UpdateState {
  status: UpdateStatus;
  currentVersion: string;
  availableVersion: string | null;
  releaseDate: string | null;
  releaseNotes: string | null;
  progress: UpdateProgress | null;
  error: string | null;
  lastCheckedAt: string | null;
  isPackaged: boolean;
}

export interface InstallUpdateResult {
  started: boolean;
  requiresConfirmation?: boolean;
  activeSession?: {
    id: number;
    subject_name: string;
    status: 'running' | 'paused';
    elapsed_seconds: number;
  };
}
