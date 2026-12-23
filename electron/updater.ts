import { app, BrowserWindow } from 'electron';
import {
  autoUpdater,
  type ProgressInfo,
  type UpdateInfo,
} from 'electron-updater';
import { closeDatabase } from './database/connection';
import { getActiveSession, pauseActiveSessionOnQuit, type SessionRecord } from './database/sessions';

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

export interface InstallResult {
  started: boolean;
  requiresConfirmation?: boolean;
  activeSession?: {
    id: number;
    subject_name: string;
    status: 'running' | 'paused';
    elapsed_seconds: number;
  };
}

let getWindowRef: () => BrowserWindow | null = () => null;
let initialized = false;
let checkInFlight = false;
let downloadInFlight = false;
let silentCheck = false;
let beforeInstallHook: (() => void) | null = null;

let state: UpdateState = {
  status: 'idle',
  currentVersion: app.getVersion(),
  availableVersion: null,
  releaseDate: null,
  releaseNotes: null,
  progress: null,
  error: null,
  lastCheckedAt: null,
  isPackaged: app.isPackaged,
};

function broadcastState(): void {
  const win = getWindowRef();
  if (win && !win.isDestroyed()) {
    win.webContents.send('updates:stateChanged', getUpdateState());
  }
}

function setState(patch: Partial<UpdateState>): void {
  state = {
    ...state,
    ...patch,
    currentVersion: app.getVersion(),
    isPackaged: app.isPackaged,
  };
  broadcastState();
}

function sanitizeReleaseNotes(raw: UpdateInfo['releaseNotes']): string | null {
  if (!raw) return null;

  let text = '';
  if (typeof raw === 'string') {
    text = raw;
  } else if (Array.isArray(raw)) {
    text = raw
      .map((entry) => (typeof entry?.note === 'string' ? entry.note : ''))
      .filter(Boolean)
      .join('\n\n');
  }

  // Strip HTML tags safely so release notes are always rendered as plain text
  const stripped = text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();

  if (!stripped) return null;
  return stripped.length > 2000 ? `${stripped.slice(0, 2000).trimEnd()}…` : stripped;
}

function formatUpdaterError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err ?? '');
  const lower = message.toLowerCase();

  if (
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('err_internet_disconnected') ||
    lower.includes('err_name_not_resolved') ||
    lower.includes('err_connection') ||
    lower.includes('network') ||
    lower.includes('offline')
  ) {
    return 'Unable to reach GitHub Releases. Please check your internet connection and try again.';
  }

  if (
    lower.includes('cannot find latest.yml') ||
    lower.includes('404') ||
    lower.includes('no published versions')
  ) {
    return 'No published update release was found on GitHub yet.';
  }

  if (lower.includes('403') || lower.includes('rate limit')) {
    return 'GitHub rate limit reached. Please wait a few minutes and try again.';
  }

  if (lower.includes('sha512') || lower.includes('checksum') || lower.includes('signature')) {
    return 'Update verification failed. The downloaded package was discarded for your safety.';
  }

  if (lower.includes('app-update.yml') || lower.includes('not packed')) {
    return 'Automatic updates are only available in the installed Windows application.';
  }

  return message ? `Update check failed: ${message.split('\n')[0]}` : 'An unexpected update error occurred.';
}

export function getUpdateState(): UpdateState {
  return {
    ...state,
    progress: state.progress ? { ...state.progress } : null,
  };
}

export function initUpdater(
  getMainWindow: () => BrowserWindow | null,
  onBeforeInstall?: () => void
): void {
  if (initialized) return;
  initialized = true;
  getWindowRef = getMainWindow;
  beforeInstallHook = onBeforeInstall ?? null;

  // Never silently download or install updates behind the user's back
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowDowngrade = false;
  autoUpdater.allowPrerelease = false;

  // Only permit an explicit local feed override in non-packaged development/testing mode
  const devFeedUrl = process.env.TRACKMYPROGRESS_DEV_UPDATE_URL?.trim();
  if (!app.isPackaged && devFeedUrl) {
    autoUpdater.forceDevUpdateConfig = true;
    autoUpdater.setFeedURL({
      provider: 'generic',
      url: devFeedUrl,
    });
  }

  autoUpdater.on('checking-for-update', () => {
    setState({
      status: 'checking',
      error: null,
    });
  });

  autoUpdater.on('update-available', (info: UpdateInfo) => {
    checkInFlight = false;
    setState({
      status: 'available',
      availableVersion: info.version,
      releaseDate: info.releaseDate ?? null,
      releaseNotes: sanitizeReleaseNotes(info.releaseNotes),
      progress: null,
      error: null,
      lastCheckedAt: new Date().toISOString(),
    });
  });

  autoUpdater.on('update-not-available', () => {
    checkInFlight = false;
    setState({
      status: 'not-available',
      availableVersion: null,
      releaseDate: null,
      releaseNotes: null,
      progress: null,
      error: null,
      lastCheckedAt: new Date().toISOString(),
    });
  });

  autoUpdater.on('download-progress', (progress: ProgressInfo) => {
    setState({
      status: 'downloading',
      progress: {
        percent: Math.min(100, Math.max(0, Math.round(progress.percent * 10) / 10)),
        bytesPerSecond: Math.max(0, Math.round(progress.bytesPerSecond)),
        transferred: Math.max(0, Math.round(progress.transferred)),
        total: Math.max(0, Math.round(progress.total)),
      },
      error: null,
    });
  });

  autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
    downloadInFlight = false;
    setState({
      status: 'downloaded',
      availableVersion: info.version,
      releaseDate: info.releaseDate ?? state.releaseDate,
      releaseNotes: sanitizeReleaseNotes(info.releaseNotes) ?? state.releaseNotes,
      progress: {
        percent: 100,
        bytesPerSecond: 0,
        transferred: state.progress?.total ?? 0,
        total: state.progress?.total ?? 0,
      },
      error: null,
    });
  });

  autoUpdater.on('error', (err) => {
    checkInFlight = false;
    downloadInFlight = false;
    const friendly = formatUpdaterError(err);

    // On silent startup checks while offline, record status cleanly without interrupting the user
    if (silentCheck && state.status === 'checking') {
      setState({
        status: 'error',
        error: friendly,
        progress: null,
        lastCheckedAt: new Date().toISOString(),
      });
      return;
    }

    setState({
      status: 'error',
      error: friendly,
      progress: null,
      lastCheckedAt: new Date().toISOString(),
    });
  });
}

export async function checkForUpdates(silent = false): Promise<UpdateState> {
  if (checkInFlight || downloadInFlight) {
    return getUpdateState();
  }

  // If update is already downloaded, keep it ready to install
  if (state.status === 'downloaded') {
    return getUpdateState();
  }

  const devFeedUrl = process.env.TRACKMYPROGRESS_DEV_UPDATE_URL?.trim();
  if (!app.isPackaged && !devFeedUrl) {
    if (!silent) {
      setState({
        status: 'error',
        error: 'Update checks run against GitHub Releases in the installed Windows application.',
        lastCheckedAt: new Date().toISOString(),
      });
    }
    return getUpdateState();
  }

  silentCheck = silent;
  checkInFlight = true;
  setState({ status: 'checking', error: null });

  try {
    await autoUpdater.checkForUpdates();
  } catch (err) {
    checkInFlight = false;
    setState({
      status: 'error',
      error: formatUpdaterError(err),
      progress: null,
      lastCheckedAt: new Date().toISOString(),
    });
  } finally {
    checkInFlight = false;
    silentCheck = false;
  }

  return getUpdateState();
}

export async function downloadUpdate(): Promise<UpdateState> {
  if (downloadInFlight) {
    return getUpdateState();
  }
  if (state.status !== 'available') {
    throw new Error('No update is currently available to download.');
  }

  downloadInFlight = true;
  setState({
    status: 'downloading',
    progress: {
      percent: 0,
      bytesPerSecond: 0,
      transferred: 0,
      total: 0,
    },
    error: null,
  });

  try {
    await autoUpdater.downloadUpdate();
  } catch (err) {
    downloadInFlight = false;
    const friendly = formatUpdaterError(err);
    setState({
      status: 'error',
      error: friendly,
      progress: null,
    });
    throw new Error(friendly);
  }

  return getUpdateState();
}

function summarizeActiveSession(session: SessionRecord) {
  return {
    id: session.id,
    subject_name: session.subject_name,
    status: session.status === 'running' ? ('running' as const) : ('paused' as const),
    elapsed_seconds: session.elapsed_seconds,
  };
}

export function installAndRestart(confirmActiveSession = false): InstallResult {
  if (state.status !== 'downloaded') {
    throw new Error('No downloaded update is ready to install.');
  }

  // Never interrupt an active study session without explicit user confirmation
  const active = getActiveSession();
  if (active && !confirmActiveSession) {
    return {
      started: false,
      requiresConfirmation: true,
      activeSession: summarizeActiveSession(active),
    };
  }

  // Flush and cleanly close SQLite before handing off to the NSIS installer
  try {
    beforeInstallHook?.();
  } catch {
    // Ignore hook errors
  }

  try {
    pauseActiveSessionOnQuit();
  } catch {
    // Best-effort pause
  }

  try {
    closeDatabase();
  } catch {
    // Best-effort WAL flush & close
  }

  // Defer quitAndInstall slightly so the IPC response resolves cleanly to the renderer
  setTimeout(() => {
    autoUpdater.quitAndInstall(false, true);
  }, 150);

  return { started: true };
}
