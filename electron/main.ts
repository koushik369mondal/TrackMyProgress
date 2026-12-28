import {
  app,
  BrowserWindow,
  Menu,
  powerMonitor,
  type MenuItemConstructorOptions,
} from 'electron';
import { spawn, type ChildProcessByStdio } from 'child_process';
import type { Readable, Writable } from 'stream';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { checkpointDatabase, closeDatabase, initDatabase } from './database/connection';
import {
  checkpointRunningSession,
  getActiveSession,
  hasRunningSession,
  pauseActiveSessionForSystemEvent,
  pauseActiveSessionOnQuit,
  recoverUnfinishedSessionsOnBoot,
  type SessionRecord,
} from './database/sessions';
import {
  initActivityMonitor,
  resolveHelperPath,
  shutdownActivityMonitor,
} from './activity/monitorEngine';
import { registerActivityHandlers } from './ipc/activityHandlers';
import { registerDashboardHandlers } from './ipc/dashboardHandlers';
import { registerSessionHandlers } from './ipc/sessionHandlers';
import { registerSubjectHandlers } from './ipc/subjectHandlers';
import { registerUpdateHandlers } from './ipc/updateHandlers';
import { checkForUpdates, initUpdater } from './updater';

let mainWindow: BrowserWindow | null = null;
let heartbeatTimer: NodeJS.Timeout | null = null;
let lastHeartbeatTickMs: number | null = null;
let startupUpdateTimer: NodeJS.Timeout | null = null;
let isShuttingDown = false;
let systemPauseListenersRegistered = false;
let sessionWatcherProc: ChildProcessByStdio<Writable, Readable, null> | null = null;
let pendingSystemPauseNotice: {
  sessionId: number;
  reason: 'lock-screen' | 'suspend';
  message: string;
} | null = null;
let unlockNoticeTimer: NodeJS.Timeout | null = null;

const HEARTBEAT_INTERVAL_MS = 5000;
const SLEEP_GAP_THRESHOLD_MS = 15000;
const LOCK_PAUSE_MESSAGE =
  'Study timer automatically paused because your screen was locked.';
const SLEEP_PAUSE_MESSAGE =
  'Study timer automatically paused because your computer went to sleep.';

const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL;
const IS_MAC = process.platform === 'darwin';
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 2.0;
const ZOOM_STEP = 0.1;

function adjustZoom(win: BrowserWindow, action: number | 'reset'): void {
  if (win.isDestroyed()) return;
  if (action === 'reset') {
    win.webContents.setZoomFactor(1);
    return;
  }
  const current = win.webContents.getZoomFactor();
  const next = Math.round((current + action) * 10) / 10;
  const clamped = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, next));
  win.webContents.setZoomFactor(clamped);
}

function registerZoomShortcuts(win: BrowserWindow): void {
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;

    // Use Cmd on macOS and Ctrl on Windows/Linux; exclude Alt so AltGr symbols are untouched
    const hasPrimaryModifier = IS_MAC ? input.meta : input.control;
    if (!hasPrimaryModifier || input.alt) return;

    const { key, code, shift } = input;

    const isZoomIn =
      key === '+' ||
      key === '=' ||
      key === 'Add' ||
      code === 'Equal' ||
      code === 'NumpadAdd';

    const isZoomOut =
      key === '-' ||
      key === '_' ||
      key === 'Subtract' ||
      code === 'Minus' ||
      code === 'NumpadSubtract';

    const isZoomReset =
      !shift && (key === '0' || code === 'Digit0' || code === 'Numpad0');

    if (isZoomIn) {
      event.preventDefault();
      adjustZoom(win, ZOOM_STEP);
    } else if (isZoomOut) {
      event.preventDefault();
      adjustZoom(win, -ZOOM_STEP);
    } else if (isZoomReset) {
      event.preventDefault();
      adjustZoom(win, 'reset');
    }
  });
}

function getWindowIconPath(): string | undefined {
  const icoPath = path.join(__dirname, '..', 'build', 'icon.ico');
  const pngPath = path.join(__dirname, '..', 'build', 'icon.png');
  if (process.platform === 'win32' && fs.existsSync(icoPath)) {
    return icoPath;
  }
  if (fs.existsSync(pngPath)) {
    return pngPath;
  }
  return undefined;
}

function setupApplicationMenu(): void {
  if (!IS_MAC) {
    // Keep clean hidden menu bar on Windows/Linux; zoom handled via before-input-event
    Menu.setApplicationMenu(null);
    return;
  }

  const getTargetWindow = () => BrowserWindow.getFocusedWindow() ?? mainWindow;

  const template: MenuItemConstructorOptions[] = [
    {
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Zoom In',
          accelerator: 'CommandOrControl+=',
          click: () => {
            const win = getTargetWindow();
            if (win) adjustZoom(win, ZOOM_STEP);
          },
        },
        {
          label: 'Zoom Out',
          accelerator: 'CommandOrControl+-',
          click: () => {
            const win = getTargetWindow();
            if (win) adjustZoom(win, -ZOOM_STEP);
          },
        },
        {
          label: 'Actual Size',
          accelerator: 'CommandOrControl+0',
          click: () => {
            const win = getTargetWindow();
            if (win) adjustZoom(win, 'reset');
          },
        },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        ...(!app.isPackaged
          ? ([{ type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' }] as MenuItemConstructorOptions[])
          : []),
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        { type: 'separator' },
        { role: 'front' },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 700,
    title: 'TrackMyProgress',
    backgroundColor: '#0B0D12',
    autoHideMenuBar: !IS_MAC,
    show: false,
    icon: getWindowIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: !app.isPackaged,
    },
  });

  registerZoomShortcuts(win);

  // Prevent opening arbitrary external popups or navigating away
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, targetUrl) => {
    const allowedPrefix = DEV_SERVER_URL ? DEV_SERVER_URL : 'file://';
    if (!targetUrl.startsWith(allowedPrefix)) {
      event.preventDefault();
    }
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  win.on('query-session-end', () => {
    // Earliest Windows shutdown/logoff warning (WM_QUERYENDSESSION) — pause & flush safely
    // without closing the DB in case the user cancels shutdown.
    handleSystemAutoPause('shutdown');
  });

  win.on('session-end', () => {
    // Windows native shutdown/logoff notification (WM_ENDSESSION)
    handleSystemAutoPause('shutdown');
    gracefulShutdown();
  });

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
  });

  if (DEV_SERVER_URL) {
    void win.loadURL(DEV_SERVER_URL);
  } else {
    void win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  return win;
}

function emitAutoPaused(
  reason: 'lock-screen' | 'suspend' | 'shutdown',
  message: string | null,
  session: SessionRecord | null
): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('sessions:autoPaused', {
    reason,
    message,
    session,
  });
}

function clearPendingSystemPauseNotice(): void {
  pendingSystemPauseNotice = null;
  if (unlockNoticeTimer) {
    clearTimeout(unlockNoticeTimer);
    unlockNoticeTimer = null;
  }
}

function getSafeSystemIdleState(): 'active' | 'idle' | 'locked' | 'unknown' {
  try {
    return powerMonitor.getSystemIdleState(1);
  } catch {
    return 'unknown';
  }
}

function handleSystemAutoPause(
  reason: 'lock-screen' | 'suspend' | 'shutdown',
  referenceMs?: number
): void {
  try {
    const result = pauseActiveSessionForSystemEvent(reason, referenceMs);
    if (!result.paused || !result.session) {
      return;
    }

    lastHeartbeatTickMs = null;

    if (reason === 'shutdown') {
      try {
        checkpointDatabase();
      } catch {
        // Best-effort WAL checkpoint before OS terminates the process
      }
    } else if (reason === 'lock-screen') {
      pendingSystemPauseNotice = {
        sessionId: result.session.id,
        reason: 'lock-screen',
        message: LOCK_PAUSE_MESSAGE,
      };
    } else if (reason === 'suspend' && !pendingSystemPauseNotice) {
      // Preserve lock-screen message when lock-screen and suspend fire together
      pendingSystemPauseNotice = {
        sessionId: result.session.id,
        reason: 'suspend',
        message: SLEEP_PAUSE_MESSAGE,
      };
    }

    // Freeze renderer timer immediately without showing a toast until unlock/wake
    emitAutoPaused(reason, null, result.session);
  } catch {
    // Never crash the main process during system power transitions
  }
}

function deliverPendingSystemPauseNotice(trigger: 'unlock-screen' | 'resume'): void {
  if (!pendingSystemPauseNotice) return;

  // When waking from sleep while still on the Windows lock screen, wait for unlock-screen
  // so the user sees the notification after unlocking instead of missing it on the lock screen.
  if (trigger === 'resume') {
    if (
      pendingSystemPauseNotice.reason === 'lock-screen' ||
      getSafeSystemIdleState() === 'locked'
    ) {
      return;
    }
  }

  const notice = pendingSystemPauseNotice;
  pendingSystemPauseNotice = null;

  if (unlockNoticeTimer) {
    clearTimeout(unlockNoticeTimer);
  }

  // Slight delay so the monitor wakes up and the user clearly sees the notification
  unlockNoticeTimer = setTimeout(() => {
    unlockNoticeTimer = null;
    try {
      const current = getActiveSession();
      if (current && current.id === notice.sessionId && current.status === 'paused') {
        emitAutoPaused(notice.reason, notice.message, current);
      }
    } catch {
      // Ignore transient read error on wake
    }
  }, 350);
}

function startNativeSessionWatcher(): void {
  if (process.platform !== 'win32' || sessionWatcherProc || isShuttingDown) {
    return;
  }

  const helperPath = resolveHelperPath();
  if (!helperPath) {
    return;
  }

  try {
    const proc = spawn(helperPath, ['--watch-session'], {
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    });
    sessionWatcherProc = proc;

    const rl = readline.createInterface({ input: proc.stdout });
    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        const msg = JSON.parse(trimmed) as { type?: string; event?: string };
        if (msg.type !== 'session_event') return;

        if (msg.event === 'lock-screen') {
          handleSystemAutoPause('lock-screen');
        } else if (msg.event === 'unlock-screen') {
          deliverPendingSystemPauseNotice('unlock-screen');
        } else if (msg.event === 'suspend') {
          handleSystemAutoPause('suspend');
        } else if (msg.event === 'resume') {
          deliverPendingSystemPauseNotice('resume');
        } else if (msg.event === 'shutdown') {
          handleSystemAutoPause('shutdown');
        }
      } catch {
        // Ignore malformed lines
      }
    });

    proc.on('error', () => {
      rl.close();
      if (sessionWatcherProc === proc) {
        sessionWatcherProc = null;
      }
    });

    proc.on('exit', () => {
      rl.close();
      if (sessionWatcherProc === proc) {
        sessionWatcherProc = null;
      }
    });
  } catch {
    sessionWatcherProc = null;
  }
}

function stopNativeSessionWatcher(): void {
  const proc = sessionWatcherProc;
  sessionWatcherProc = null;
  if (!proc) return;
  try {
    proc.stdin.write('{"cmd":"stop"}\n');
    proc.stdin.end();
  } catch {
    // Ignore broken pipe during shutdown
  }
  setTimeout(() => {
    if (!proc.killed) {
      try {
        proc.kill();
      } catch {
        // Ignore
      }
    }
  }, 500);
}

function registerSystemPowerListeners(): void {
  if (systemPauseListenersRegistered) return;
  systemPauseListenersRegistered = true;

  // Lock screen (Win + L / macOS lock): immediately pause active timer
  powerMonitor.on('lock-screen', () => {
    handleSystemAutoPause('lock-screen');
  });

  // Unlock screen: NEVER auto-resume; inform the user that the timer was paused
  powerMonitor.on('unlock-screen', () => {
    deliverPendingSystemPauseNotice('unlock-screen');
  });

  // Sleep / suspend: immediately pause before system enters sleep
  powerMonitor.on('suspend', () => {
    handleSystemAutoPause('suspend');
  });

  // Wake / resume: NEVER auto-resume; notify if paused specifically by sleep
  powerMonitor.on('resume', () => {
    deliverPendingSystemPauseNotice('resume');
  });

  // Shutdown (Linux/macOS; Windows also triggers win 'query-session-end' / 'session-end' & app 'before-quit')
  powerMonitor.on('shutdown', () => {
    handleSystemAutoPause('shutdown');
    gracefulShutdown();
  });

  // Lightweight Windows native WTSRegisterSessionNotification fallback (0% CPU)
  startNativeSessionWatcher();
}

function startHeartbeat(): void {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
  }
  lastHeartbeatTickMs = null;

  // Runs lightweight heartbeat every 5s ONLY when a session is actively running
  heartbeatTimer = setInterval(() => {
    if (!hasRunningSession()) {
      lastHeartbeatTickMs = null;
      return;
    }

    const nowMs = Date.now();

    // Fallback 1: Detect unnotified sleep / Modern Standby via wall-clock gap
    if (lastHeartbeatTickMs !== null && nowMs - lastHeartbeatTickMs > SLEEP_GAP_THRESHOLD_MS) {
      handleSystemAutoPause('suspend', lastHeartbeatTickMs);
      return;
    }

    // Fallback 2: Detect missed lock-screen event via OS idle/lock state check
    if (getSafeSystemIdleState() === 'locked') {
      handleSystemAutoPause('lock-screen', lastHeartbeatTickMs ?? nowMs);
      return;
    }

    lastHeartbeatTickMs = nowMs;

    try {
      checkpointRunningSession();
    } catch {
      // Ignore transient checkpoint errors
    }
  }, HEARTBEAT_INTERVAL_MS);
}

function stopHeartbeat(): void {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  lastHeartbeatTickMs = null;
}

function gracefulShutdown(): void {
  if (isShuttingDown) return;
  isShuttingDown = true;
  if (startupUpdateTimer) {
    clearTimeout(startupUpdateTimer);
    startupUpdateTimer = null;
  }
  clearPendingSystemPauseNotice();
  stopHeartbeat();
  stopNativeSessionWatcher();
  try {
    shutdownActivityMonitor();
  } catch {
    // Best-effort activity monitor shutdown
  }
  try {
    pauseActiveSessionOnQuit();
  } catch {
    // Best-effort pause on shutdown
  }
  try {
    closeDatabase();
  } catch {
    // Ignore close errors
  }
}

// Single-instance lock ensures two windows never race against the same SQLite DB
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    // Initialize SQLite in OS userData directory (never inside temp/build directory)
    const dbPath = path.join(app.getPath('userData'), 'trackmyprogress.sqlite');
    initDatabase(dbPath);
    recoverUnfinishedSessionsOnBoot();

    registerSubjectHandlers();
    registerSessionHandlers({
      onUserSessionAction: clearPendingSystemPauseNotice,
    });
    registerDashboardHandlers(() => mainWindow);
    registerUpdateHandlers();
    registerActivityHandlers();

    initUpdater(
      () => mainWindow,
      () => {
        if (startupUpdateTimer) {
          clearTimeout(startupUpdateTimer);
          startupUpdateTimer = null;
        }
        clearPendingSystemPauseNotice();
        stopHeartbeat();
        stopNativeSessionWatcher();
        shutdownActivityMonitor();
      }
    );

    setupApplicationMenu();
    registerSystemPowerListeners();
    mainWindow = createMainWindow();
    startHeartbeat();
    initActivityMonitor(() => mainWindow);

    // Check for updates shortly after startup without blocking initial render
    startupUpdateTimer = setTimeout(() => {
      void checkForUpdates(true);
    }, 3000);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow();
      } else if (mainWindow) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
      }
    });
  });

  app.on('before-quit', () => {
    gracefulShutdown();
  });

  app.on('window-all-closed', () => {
    // On macOS, keep the app and SQLite connection alive in the Dock until Cmd+Q
    if (!IS_MAC) {
      gracefulShutdown();
      app.quit();
    }
  });
}
