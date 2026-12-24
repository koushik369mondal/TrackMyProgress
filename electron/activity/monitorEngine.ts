import { app, BrowserWindow, powerMonitor, shell } from 'electron';
import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import {
  extractDomainFromUrl,
  getActivitySettings,
  logActivityEvent,
  persistActivityInterval,
  resolveClassification,
  updateActivitySettings,
  type ActivitySettings,
  type ClassificationSource,
  type DetectionMethod,
} from '../database/activity';
import type { ActivityCategory } from '../database/schema';

export type HelperPermissionStatus = 'granted' | 'missing' | 'not_required' | 'unknown';
export type UrlDetectionCapability =
  | 'live_uia'
  | 'live_ax'
  | 'fallback_title'
  | 'private_excluded'
  | 'permission_missing'
  | 'unavailable'
  | 'standby';

export interface ActivityMonitorStatus {
  platform: string;
  helperAvailable: boolean;
  helperPath: string | null;
  helperRunning: boolean;
  trackingEnabled: boolean;
  paused: boolean;
  isIdle: boolean;
  isSleeping: boolean;
  permissionStatus: HelperPermissionStatus;
  appMonitoringStatus: 'active' | 'paused' | 'stopped' | 'unavailable';
  browserMonitoringStatus: 'active' | 'standby' | 'permission_missing' | 'unavailable';
  urlDetectionStatus: UrlDetectionCapability;
  currentApp: string | null;
  currentProcess: string | null;
  currentDomain: string | null;
  currentWindowTitle: string | null;
  currentCategory: ActivityCategory | null;
  lastUpdatedAt: string | null;
  lastError: string | null;
}

interface HelperSnapshot {
  type: 'snapshot';
  timestamp: string;
  hwnd: number;
  pid: number;
  processName: string;
  appName: string;
  executablePath: string;
  bundleId?: string;
  windowTitle: string;
  url: string;
  urlStatus: string;
  detectionMethod: string;
  permissions?: string;
  isBrowser: boolean;
  isPrivate: boolean;
  idleMs: number;
}

interface ActiveInterval {
  dbId: number | null;
  persistedSeconds: number;
  applicationId: number;
  websiteId: number | null;
  appName: string;
  processName: string;
  windowTitle: string;
  domain: string | null;
  category: ActivityCategory;
  classificationSource: ClassificationSource;
  detectionMethod: DetectionMethod;
  isBrowser: boolean;
  isPrivate: boolean;
  startTimeMs: number;
  lastSeenMs: number;
  lastFlushMs: number;
}

const CHECKPOINT_INTERVAL_MS = 30_000;
const MAX_GAP_MS = 10 * 60 * 1000; // Guard against clock jumps/sleep gaps

let getWindowRef: () => BrowserWindow | null = () => null;
let helperProc: ChildProcessWithoutNullStreams | null = null;
let powerListenersRegistered = false;
let initialized = false;
let shuttingDown = false;
let restartAttempts = 0;
let restartTimer: NodeJS.Timeout | null = null;
let idleStartedAtMs: number | null = null;
let activeInterval: ActiveInterval | null = null;
let lastBroadcastKey = '';

let status: ActivityMonitorStatus = {
  platform: process.platform,
  helperAvailable: false,
  helperPath: null,
  helperRunning: false,
  trackingEnabled: false,
  paused: false,
  isIdle: false,
  isSleeping: false,
  permissionStatus: process.platform === 'win32' ? 'not_required' : 'unknown',
  appMonitoringStatus: 'stopped',
  browserMonitoringStatus: 'standby',
  urlDetectionStatus: 'standby',
  currentApp: null,
  currentProcess: null,
  currentDomain: null,
  currentWindowTitle: null,
  currentCategory: null,
  lastUpdatedAt: null,
  lastError: null,
};

export function resolveHelperPath(): string | null {
  const candidates: string[] = [];

  if (process.platform === 'win32') {
    if (process.resourcesPath) {
      candidates.push(path.join(process.resourcesPath, 'native', 'TrackMyProgressMonitor.exe'));
    }
    candidates.push(
      path.join(app.getAppPath(), 'native', 'windows', 'build', 'TrackMyProgressMonitor.exe')
    );
    candidates.push(
      path.join(__dirname, '..', '..', 'native', 'windows', 'build', 'TrackMyProgressMonitor.exe')
    );
  } else if (process.platform === 'darwin') {
    if (process.resourcesPath) {
      candidates.push(path.join(process.resourcesPath, 'native', 'TrackMyProgressMonitor'));
    }
    candidates.push(
      path.join(app.getAppPath(), 'native', 'macos', 'build', 'TrackMyProgressMonitor')
    );
    candidates.push(
      path.join(__dirname, '..', '..', 'native', 'macos', 'build', 'TrackMyProgressMonitor')
    );
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function broadcastStatus(force = false): void {
  const key = JSON.stringify({
    trackingEnabled: status.trackingEnabled,
    paused: status.paused,
    isIdle: status.isIdle,
    isSleeping: status.isSleeping,
    helperRunning: status.helperRunning,
    permissionStatus: status.permissionStatus,
    appMonitoringStatus: status.appMonitoringStatus,
    browserMonitoringStatus: status.browserMonitoringStatus,
    urlDetectionStatus: status.urlDetectionStatus,
    currentProcess: status.currentProcess,
    currentDomain: status.currentDomain,
    currentCategory: status.currentCategory,
    lastError: status.lastError,
  });

  if (!force && key === lastBroadcastKey) return;
  lastBroadcastKey = key;

  const win = getWindowRef();
  if (win && !win.isDestroyed()) {
    win.webContents.send('activity:statusChanged', getActivityMonitorStatus());
  }
}

export function getActivityMonitorStatus(): ActivityMonitorStatus {
  return { ...status };
}

function sendHelperCommand(cmd: Record<string, unknown>): void {
  if (!helperProc || helperProc.stdin.destroyed || !helperProc.stdin.writable) return;
  try {
    helperProc.stdin.write(`${JSON.stringify(cmd)}\n`);
  } catch {
    // Ignore broken pipe during shutdown
  }
}

function flushActiveInterval(forceEndTimeMs?: number): void {
  if (!activeInterval) return;

  const endMs = forceEndTimeMs ?? activeInterval.lastSeenMs;
  const durationSeconds = Math.max(0, Math.round((endMs - activeInterval.startTimeMs) / 1000));

  // Ignore micro-flashes (< 1s) when not already persisted
  if (durationSeconds < 1 && activeInterval.dbId === null) {
    activeInterval = null;
    return;
  }

  try {
    persistActivityInterval({
      existingId: activeInterval.dbId,
      previousDurationSeconds: activeInterval.persistedSeconds,
      applicationId: activeInterval.applicationId,
      websiteId: activeInterval.websiteId,
      appName: activeInterval.appName,
      processName: activeInterval.processName,
      windowTitle: activeInterval.windowTitle,
      domain: activeInterval.domain,
      category: activeInterval.category,
      classificationSource: activeInterval.classificationSource,
      detectionMethod: activeInterval.detectionMethod,
      isBrowser: activeInterval.isBrowser,
      isPrivate: activeInterval.isPrivate,
      startTime: new Date(activeInterval.startTimeMs).toISOString(),
      endTime: new Date(Math.max(activeInterval.startTimeMs, endMs)).toISOString(),
      durationSeconds,
    });
  } catch {
    // Never crash the main process on transient DB error
  } finally {
    activeInterval = null;
  }
}

function checkpointActiveInterval(nowMs: number): void {
  if (!activeInterval) return;
  if (nowMs - activeInterval.lastFlushMs < CHECKPOINT_INTERVAL_MS) return;

  const durationSeconds = Math.max(0, Math.round((nowMs - activeInterval.startTimeMs) / 1000));
  if (durationSeconds < 1) return;

  try {
    const dbId = persistActivityInterval({
      existingId: activeInterval.dbId,
      previousDurationSeconds: activeInterval.persistedSeconds,
      applicationId: activeInterval.applicationId,
      websiteId: activeInterval.websiteId,
      appName: activeInterval.appName,
      processName: activeInterval.processName,
      windowTitle: activeInterval.windowTitle,
      domain: activeInterval.domain,
      category: activeInterval.category,
      classificationSource: activeInterval.classificationSource,
      detectionMethod: activeInterval.detectionMethod,
      isBrowser: activeInterval.isBrowser,
      isPrivate: activeInterval.isPrivate,
      startTime: new Date(activeInterval.startTimeMs).toISOString(),
      endTime: new Date(nowMs).toISOString(),
      durationSeconds,
    });
    activeInterval.dbId = dbId;
    activeInterval.persistedSeconds = durationSeconds;
    activeInterval.lastFlushMs = nowMs;
  } catch {
    // Best-effort checkpoint
  }
}

function mapUrlCapability(snapshot: HelperSnapshot): UrlDetectionCapability {
  if (snapshot.urlStatus === 'permission_missing') return 'permission_missing';
  if (snapshot.urlStatus === 'private_excluded') return 'private_excluded';
  if (!snapshot.isBrowser) return status.urlDetectionStatus === 'unavailable' ? 'unavailable' : 'standby';
  if (snapshot.detectionMethod === 'uia_url') return 'live_uia';
  if (snapshot.detectionMethod === 'ax_url') return 'live_ax';
  if (snapshot.detectionMethod === 'window_title') return 'fallback_title';
  return 'unavailable';
}

function handleSnapshot(snapshot: HelperSnapshot): void {
  if (status.paused || status.isSleeping || !status.trackingEnabled) return;

  const settings = getActivitySettings();
  const nowMs = Date.now();
  const idleThresholdMs = settings.idleThresholdSeconds * 1000;

  if (snapshot.permissions === 'granted') {
    status.permissionStatus = 'granted';
  } else if (snapshot.permissions === 'missing') {
    status.permissionStatus = 'missing';
  } else if (process.platform === 'win32') {
    status.permissionStatus = 'not_required';
  }

  // Handle idle transitions
  if (snapshot.idleMs >= idleThresholdMs) {
    if (!status.isIdle) {
      status.isIdle = true;
      idleStartedAtMs = nowMs - snapshot.idleMs;
      flushActiveInterval(Math.max(activeInterval?.startTimeMs ?? nowMs, idleStartedAtMs));
      logActivityEvent({
        eventType: 'idle_start',
        appName: status.currentApp,
        processName: status.currentProcess,
        details: `Idle threshold reached (${settings.idleThresholdSeconds}s)`,
      });
      status.appMonitoringStatus = 'paused';
      status.lastUpdatedAt = new Date(nowMs).toISOString();
      broadcastStatus();
    }
    return;
  }

  if (status.isIdle) {
    const idleSec = idleStartedAtMs ? Math.max(0, Math.round((nowMs - idleStartedAtMs) / 1000)) : 0;
    status.isIdle = false;
    idleStartedAtMs = null;
    status.appMonitoringStatus = 'active';
    logActivityEvent({
      eventType: 'idle_end',
      details: `Returned after ${idleSec}s idle`,
    });
    broadcastStatus();
  }

  // No active foreground window
  if (!snapshot.processName) {
    flushActiveInterval();
    status.currentApp = null;
    status.currentProcess = null;
    status.currentDomain = null;
    status.currentWindowTitle = null;
    status.currentCategory = null;
    status.lastUpdatedAt = new Date(nowMs).toISOString();
    broadcastStatus();
    return;
  }

  // Respect private browsing exclusion
  if (snapshot.isPrivate && settings.excludePrivateBrowsing) {
    flushActiveInterval();
    status.currentApp = snapshot.appName;
    status.currentProcess = snapshot.processName;
    status.currentDomain = null;
    status.currentWindowTitle = 'Private Browsing (Excluded)';
    status.currentCategory = null;
    status.browserMonitoringStatus = 'active';
    status.urlDetectionStatus = 'private_excluded';
    status.lastUpdatedAt = new Date(nowMs).toISOString();
    broadcastStatus();
    return;
  }

  // Extract domain ONLY by default (never store sensitive full URLs!)
  const domain = snapshot.isBrowser ? extractDomainFromUrl(snapshot.url) : null;
  const windowTitle = settings.storeWindowTitles ? snapshot.windowTitle : '';

  const detectionMethod: DetectionMethod =
    snapshot.detectionMethod === 'uia_url'
      ? 'uia_url'
      : snapshot.detectionMethod === 'ax_url'
      ? 'ax_url'
      : snapshot.detectionMethod === 'window_title'
      ? 'window_title'
      : 'app_only';

  const classification = resolveClassification({
    processName: snapshot.processName,
    appName: snapshot.appName,
    executablePath: snapshot.executablePath,
    bundleId: snapshot.bundleId,
    domain,
  });

  // Skip excluded applications or websites cleanly
  if (classification.isExcluded) {
    flushActiveInterval();
    status.currentApp = snapshot.appName;
    status.currentProcess = snapshot.processName;
    status.currentDomain = domain;
    status.currentWindowTitle = null;
    status.currentCategory = null;
    status.lastUpdatedAt = new Date(nowMs).toISOString();
    broadcastStatus();
    return;
  }

  status.appMonitoringStatus = 'active';
  status.browserMonitoringStatus =
    status.permissionStatus === 'missing'
      ? 'permission_missing'
      : snapshot.isBrowser
      ? 'active'
      : 'standby';
  status.urlDetectionStatus = mapUrlCapability(snapshot);
  status.currentApp = snapshot.appName;
  status.currentProcess = snapshot.processName;
  status.currentDomain = domain;
  status.currentWindowTitle = windowTitle || null;
  status.currentCategory = classification.category;
  status.lastUpdatedAt = new Date(nowMs).toISOString();

  // Check if context switched (app, domain, or browser tab title changed)
  if (activeInterval) {
    const gap = nowMs - activeInterval.lastSeenMs;
    if (gap > MAX_GAP_MS) {
      // Clock jump or unnotified sleep — close old interval cleanly
      flushActiveInterval(activeInterval.lastSeenMs);
    } else {
      const sameApp = activeInterval.processName === snapshot.processName;
      const sameDomain = (activeInterval.domain ?? '') === (domain ?? '');
      const sameBrowserTab =
        !snapshot.isBrowser ||
        (sameDomain &&
          (domain !== null || activeInterval.windowTitle === windowTitle));

      if (sameApp && sameDomain && sameBrowserTab) {
        activeInterval.lastSeenMs = nowMs;
        activeInterval.windowTitle = windowTitle;
        activeInterval.category = classification.category;
        activeInterval.classificationSource = classification.source;
        activeInterval.detectionMethod = detectionMethod;
        checkpointActiveInterval(nowMs);
        broadcastStatus();
        return;
      }

      // Context changed! Log switch event & flush previous interval
      if (!sameApp) {
        logActivityEvent({
          eventType: 'app_switch',
          appName: snapshot.appName,
          processName: snapshot.processName,
          domain,
          windowTitle: windowTitle || null,
          details: `Switched from ${activeInterval.appName} to ${snapshot.appName}`,
        });
      } else if (snapshot.isBrowser && (!sameDomain || activeInterval.windowTitle !== windowTitle)) {
        logActivityEvent({
          eventType: 'tab_switch',
          appName: snapshot.appName,
          processName: snapshot.processName,
          domain,
          windowTitle: windowTitle || null,
          details: domain ? `Visited ${domain}` : 'Switched browser tab',
        });
      }

      flushActiveInterval(nowMs);
    }
  } else {
    logActivityEvent({
      eventType: 'app_switch',
      appName: snapshot.appName,
      processName: snapshot.processName,
      domain,
      windowTitle: windowTitle || null,
      details: `Started tracking ${snapshot.appName}`,
    });
  }

  activeInterval = {
    dbId: null,
    persistedSeconds: 0,
    applicationId: classification.applicationId,
    websiteId: classification.websiteId,
    appName: snapshot.appName,
    processName: snapshot.processName,
    windowTitle,
    domain,
    category: classification.category,
    classificationSource: classification.source,
    detectionMethod,
    isBrowser: snapshot.isBrowser,
    isPrivate: snapshot.isPrivate,
    startTimeMs: nowMs,
    lastSeenMs: nowMs,
    lastFlushMs: nowMs,
  };

  broadcastStatus();
}

function handleHelperMessage(line: string): void {
  const trimmed = line.trim();
  if (!trimmed) return;

  try {
    const msg = JSON.parse(trimmed) as Record<string, unknown>;
    if (msg.type === 'ready') {
      restartAttempts = 0;
      status.helperRunning = true;
      status.lastError = null;
      if (msg.permissions === 'granted') status.permissionStatus = 'granted';
      else if (msg.permissions === 'missing') status.permissionStatus = 'missing';
      else if (process.platform === 'win32') status.permissionStatus = 'not_required';
      broadcastStatus(true);
      return;
    }

    if (msg.type === 'permission') {
      status.permissionStatus = msg.permissions === 'granted' ? 'granted' : 'missing';
      if (status.permissionStatus === 'missing') {
        logActivityEvent({
          eventType: 'permission_missing',
          details: 'macOS Accessibility permission is required for window title and browser monitoring.',
        });
      }
      broadcastStatus(true);
      return;
    }

    if (msg.type === 'snapshot') {
      handleSnapshot(msg as unknown as HelperSnapshot);
      return;
    }

    if (msg.type === 'error' && typeof msg.message === 'string') {
      status.lastError = msg.message;
      broadcastStatus();
    }
  } catch {
    // Ignore malformed output line
  }
}

function spawnHelper(settings: ActivitySettings): void {
  if (helperProc) return;

  const helperPath = resolveHelperPath();
  status.helperPath = helperPath;
  status.helperAvailable = Boolean(helperPath);

  if (!helperPath) {
    status.helperRunning = false;
    status.appMonitoringStatus = 'unavailable';
    status.browserMonitoringStatus = 'unavailable';
    status.urlDetectionStatus = 'unavailable';
    status.lastError =
      process.platform === 'darwin'
        ? 'Native macOS monitoring helper binary is not bundled in this build.'
        : 'Native monitoring helper executable was not found.';
    broadcastStatus(true);
    return;
  }

  try {
    const proc = spawn(helperPath, [], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    helperProc = proc;
    status.helperRunning = true;
    status.lastError = null;

    const rl = readline.createInterface({ input: proc.stdout });
    rl.on('line', handleHelperMessage);

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString().trim();
      if (text) {
        status.lastError = text.slice(0, 240);
      }
    });

    proc.on('error', (err) => {
      status.helperRunning = false;
      status.lastError = err.message;
      helperProc = null;
      broadcastStatus(true);
    });

    proc.on('exit', () => {
      rl.close();
      helperProc = null;
      status.helperRunning = false;

      if (!shuttingDown && status.trackingEnabled && !status.paused && restartAttempts < 3) {
        restartAttempts += 1;
        restartTimer = setTimeout(() => {
          restartTimer = null;
          if (!shuttingDown && status.trackingEnabled && !status.paused) {
            spawnHelper(getActivitySettings());
          }
        }, 2000 * restartAttempts);
      } else {
        broadcastStatus(true);
      }
    });

    // Apply current settings immediately
    sendHelperCommand({ cmd: 'poll_interval', ms: settings.pollIntervalMs });
    sendHelperCommand({ cmd: 'exclude_private', value: settings.excludePrivateBrowsing });
    if (status.paused || status.isSleeping) {
      sendHelperCommand({ cmd: 'pause' });
    }
    broadcastStatus(true);
  } catch (err) {
    status.helperRunning = false;
    status.appMonitoringStatus = 'unavailable';
    status.lastError = err instanceof Error ? err.message : 'Failed to start native monitor.';
    broadcastStatus(true);
  }
}

function stopHelper(): void {
  if (restartTimer) {
    clearTimeout(restartTimer);
    restartTimer = null;
  }
  const proc = helperProc;
  helperProc = null;
  if (proc) {
    try {
      sendHelperCommand({ cmd: 'stop' });
      proc.stdin.end();
    } catch {
      // Ignore
    }
    setTimeout(() => {
      if (!proc.killed) {
        try {
          proc.kill();
        } catch {
          // Ignore
        }
      }
    }, 600);
  }
  status.helperRunning = false;
}

function registerPowerListeners(): void {
  if (powerListenersRegistered) return;
  powerListenersRegistered = true;

  const onPauseForPower = (reason: 'sleep' | 'lock') => {
    if (!status.trackingEnabled) return;
    flushActiveInterval();
    status.isSleeping = true;
    status.appMonitoringStatus = 'paused';
    sendHelperCommand({ cmd: 'pause' });
    logActivityEvent({
      eventType: 'sleep',
      details: reason === 'lock' ? 'Screen locked' : 'System suspended',
    });
    broadcastStatus(true);
  };

  const onResumeFromPower = (reason: 'wake' | 'unlock') => {
    if (!status.isSleeping) return;
    status.isSleeping = false;
    if (status.trackingEnabled && !status.paused) {
      status.appMonitoringStatus = 'active';
      sendHelperCommand({ cmd: 'resume' });
    }
    logActivityEvent({
      eventType: 'wake',
      details: reason === 'unlock' ? 'Screen unlocked' : 'System resumed',
    });
    broadcastStatus(true);
  };

  powerMonitor.on('suspend', () => onPauseForPower('sleep'));
  powerMonitor.on('resume', () => onResumeFromPower('wake'));
  powerMonitor.on('lock-screen', () => onPauseForPower('lock'));
  powerMonitor.on('unlock-screen', () => onResumeFromPower('unlock'));
}

export function initActivityMonitor(getMainWindow: () => BrowserWindow | null): void {
  if (initialized) return;
  initialized = true;
  shuttingDown = false;
  getWindowRef = getMainWindow;

  const helperPath = resolveHelperPath();
  status.helperPath = helperPath;
  status.helperAvailable = Boolean(helperPath);

  registerPowerListeners();

  const settings = getActivitySettings();
  status.trackingEnabled = settings.trackingEnabled;
  status.paused = false;

  if (settings.trackingEnabled) {
    status.appMonitoringStatus = 'active';
    spawnHelper(settings);
    logActivityEvent({ eventType: 'tracking_start', details: 'Activity tracking started on launch' });
  } else {
    status.appMonitoringStatus = 'stopped';
  }
}

export function setTrackingEnabled(enabled: boolean): ActivityMonitorStatus {
  const settings = updateActivitySettings({ trackingEnabled: enabled });
  status.trackingEnabled = enabled;
  status.paused = false;
  status.isIdle = false;

  if (enabled) {
    restartAttempts = 0;
    status.appMonitoringStatus = 'active';
    spawnHelper(settings);
    sendHelperCommand({ cmd: 'resume' });
    logActivityEvent({ eventType: 'tracking_start', details: 'Activity tracking enabled by user' });
  } else {
    flushActiveInterval();
    stopHelper();
    status.appMonitoringStatus = 'stopped';
    status.browserMonitoringStatus = 'standby';
    status.urlDetectionStatus = 'standby';
    status.currentApp = null;
    status.currentProcess = null;
    status.currentDomain = null;
    status.currentWindowTitle = null;
    status.currentCategory = null;
    logActivityEvent({ eventType: 'tracking_pause', details: 'Activity tracking disabled by user' });
  }

  broadcastStatus(true);
  return getActivityMonitorStatus();
}

export function pauseActivityTracking(): ActivityMonitorStatus {
  if (!status.trackingEnabled || status.paused) return getActivityMonitorStatus();
  flushActiveInterval();
  status.paused = true;
  status.appMonitoringStatus = 'paused';
  sendHelperCommand({ cmd: 'pause' });
  logActivityEvent({ eventType: 'tracking_pause', details: 'Activity tracking paused by user' });
  broadcastStatus(true);
  return getActivityMonitorStatus();
}

export function resumeActivityTracking(): ActivityMonitorStatus {
  if (!status.trackingEnabled || !status.paused) return getActivityMonitorStatus();
  status.paused = false;
  status.isIdle = false;
  status.appMonitoringStatus = 'active';
  if (!helperProc) {
    spawnHelper(getActivitySettings());
  } else {
    sendHelperCommand({ cmd: 'resume' });
  }
  logActivityEvent({ eventType: 'tracking_resume', details: 'Activity tracking resumed by user' });
  broadcastStatus(true);
  return getActivityMonitorStatus();
}

export function applyActivitySettingsUpdate(partial: Partial<ActivitySettings>): ActivitySettings {
  const next = updateActivitySettings(partial);

  if (partial.trackingEnabled !== undefined && partial.trackingEnabled !== status.trackingEnabled) {
    setTrackingEnabled(partial.trackingEnabled);
  } else if (helperProc) {
    sendHelperCommand({ cmd: 'poll_interval', ms: next.pollIntervalMs });
    sendHelperCommand({ cmd: 'exclude_private', value: next.excludePrivateBrowsing });
  }

  broadcastStatus(true);
  return next;
}

export function requestAccessibilityPermission(): void {
  if (process.platform !== 'darwin') return;
  if (helperProc) {
    sendHelperCommand({ cmd: 'request_permission' });
  }
  void shell.openExternal(
    'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility'
  );
}

export function shutdownActivityMonitor(): void {
  shuttingDown = true;
  flushActiveInterval();
  stopHelper();
}
