import { app, BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';
import { closeDatabase, initDatabase } from './database/connection';
import {
  checkpointRunningSession,
  hasRunningSession,
  pauseActiveSessionOnQuit,
  recoverUnfinishedSessionsOnBoot,
} from './database/sessions';
import { registerDashboardHandlers } from './ipc/dashboardHandlers';
import { registerSessionHandlers } from './ipc/sessionHandlers';
import { registerSubjectHandlers } from './ipc/subjectHandlers';

let mainWindow: BrowserWindow | null = null;
let heartbeatTimer: NodeJS.Timeout | null = null;
let isShuttingDown = false;

const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL;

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

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 700,
    title: 'TrackMyProgress',
    backgroundColor: '#0B0D12',
    autoHideMenuBar: true,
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

function startHeartbeat(): void {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
  }
  // Runs lightweight heartbeat every 5s ONLY when a session is actively running
  heartbeatTimer = setInterval(() => {
    if (hasRunningSession()) {
      try {
        checkpointRunningSession();
      } catch {
        // Ignore transient checkpoint errors
      }
    }
  }, 5000);
}

function stopHeartbeat(): void {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

function gracefulShutdown(): void {
  if (isShuttingDown) return;
  isShuttingDown = true;
  stopHeartbeat();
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
    registerSessionHandlers();
    registerDashboardHandlers(() => mainWindow);

    mainWindow = createMainWindow();
    startHeartbeat();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow();
      }
    });
  });

  app.on('before-quit', () => {
    gracefulShutdown();
  });

  app.on('window-all-closed', () => {
    gracefulShutdown();
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
