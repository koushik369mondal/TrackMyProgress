import { ipcMain } from 'electron';
import {
  addOrUpdateCustomWebsiteRule,
  clearActivityHistory,
  getActivityDashboard,
  getActivitySettings,
  getTrackedApplications,
  getTrackedWebsites,
  reclassifyActivitySession,
  updateApplicationRule,
  updateWebsiteRule,
} from '../database/activity';
import type { ActivityCategory } from '../database/schema';
import {
  applyActivitySettingsUpdate,
  getActivityMonitorStatus,
  pauseActivityTracking,
  requestAccessibilityPermission,
  resumeActivityTracking,
  setTrackingEnabled,
} from '../activity/monitorEngine';
import {
  assertNonEmptyString,
  assertOptionalBoolean,
  assertOptionalDateString,
  assertPositiveInt,
  fail,
  isPlainObject,
  ok,
} from './validation';

const VALID_CATEGORIES = new Set<ActivityCategory>([
  'productive',
  'distracting',
  'neutral',
  'unknown',
]);

function assertCategory(value: unknown): ActivityCategory {
  if (typeof value !== 'string' || !VALID_CATEGORIES.has(value as ActivityCategory)) {
    throw new Error('Invalid category: expected productive, distracting, neutral, or unknown.');
  }
  return value as ActivityCategory;
}

export function registerActivityHandlers(): void {
  ipcMain.handle('activity:getStatus', () => {
    try {
      return ok(getActivityMonitorStatus());
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:getDashboard', (_event, dateStr?: unknown) => {
    try {
      const date = assertOptionalDateString(dateStr, 'date');
      return ok(getActivityDashboard(date));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:getSettings', () => {
    try {
      return ok(getActivitySettings());
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:updateSettings', (_event, payload: unknown) => {
    try {
      if (!isPlainObject(payload)) {
        throw new Error('Invalid activity settings payload.');
      }

      const partial: Record<string, unknown> = {};
      if (payload.trackingEnabled !== undefined) {
        partial.trackingEnabled = assertOptionalBoolean(payload.trackingEnabled, 'trackingEnabled');
      }
      if (payload.excludePrivateBrowsing !== undefined) {
        partial.excludePrivateBrowsing = assertOptionalBoolean(
          payload.excludePrivateBrowsing,
          'excludePrivateBrowsing'
        );
      }
      if (payload.storeDomainsOnly !== undefined) {
        partial.storeDomainsOnly = assertOptionalBoolean(payload.storeDomainsOnly, 'storeDomainsOnly');
      }
      if (payload.storeWindowTitles !== undefined) {
        partial.storeWindowTitles = assertOptionalBoolean(
          payload.storeWindowTitles,
          'storeWindowTitles'
        );
      }
      if (payload.idleThresholdSeconds !== undefined) {
        if (
          typeof payload.idleThresholdSeconds !== 'number' ||
          !Number.isFinite(payload.idleThresholdSeconds) ||
          payload.idleThresholdSeconds < 30 ||
          payload.idleThresholdSeconds > 3600
        ) {
          throw new Error('Idle threshold must be between 30 and 3600 seconds.');
        }
        partial.idleThresholdSeconds = Math.round(payload.idleThresholdSeconds);
      }
      if (payload.pollIntervalMs !== undefined) {
        if (
          typeof payload.pollIntervalMs !== 'number' ||
          !Number.isFinite(payload.pollIntervalMs) ||
          payload.pollIntervalMs < 500 ||
          payload.pollIntervalMs > 10000
        ) {
          throw new Error('Polling interval must be between 500 and 10000 milliseconds.');
        }
        partial.pollIntervalMs = Math.round(payload.pollIntervalMs);
      }

      return ok(applyActivitySettingsUpdate(partial));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:setEnabled', (_event, enabled: unknown) => {
    try {
      const flag = assertOptionalBoolean(enabled, 'enabled');
      if (flag === undefined) {
        throw new Error('enabled flag is required.');
      }
      return ok(setTrackingEnabled(flag));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:pause', () => {
    try {
      return ok(pauseActivityTracking());
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:resume', () => {
    try {
      return ok(resumeActivityTracking());
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:requestPermission', () => {
    try {
      requestAccessibilityPermission();
      return ok(true);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:getApplications', () => {
    try {
      return ok(getTrackedApplications());
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:getWebsites', () => {
    try {
      return ok(getTrackedWebsites());
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:updateApplicationRule', (_event, id: unknown, payload: unknown) => {
    try {
      const appId = assertPositiveInt(id, 'application id');
      if (!isPlainObject(payload)) {
        throw new Error('Invalid application rule payload.');
      }
      const category = payload.category !== undefined ? assertCategory(payload.category) : undefined;
      const isExcluded = assertOptionalBoolean(payload.isExcluded, 'isExcluded');
      return ok(updateApplicationRule(appId, { category, isExcluded }));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:updateWebsiteRule', (_event, id: unknown, payload: unknown) => {
    try {
      const webId = assertPositiveInt(id, 'website id');
      if (!isPlainObject(payload)) {
        throw new Error('Invalid website rule payload.');
      }
      const category = payload.category !== undefined ? assertCategory(payload.category) : undefined;
      const isExcluded = assertOptionalBoolean(payload.isExcluded, 'isExcluded');
      return ok(updateWebsiteRule(webId, { category, isExcluded }));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:addWebsiteRule', (_event, payload: unknown) => {
    try {
      if (!isPlainObject(payload)) {
        throw new Error('Invalid website rule payload.');
      }
      const domain = assertNonEmptyString(payload.domain, 'Domain', 180);
      const category = assertCategory(payload.category);
      const isExcluded = assertOptionalBoolean(payload.isExcluded, 'isExcluded') ?? false;
      return ok(addOrUpdateCustomWebsiteRule(domain, category, isExcluded));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:reclassifySession', (_event, id: unknown, payload: unknown) => {
    try {
      const sessionId = assertPositiveInt(id, 'activity session id');
      if (!isPlainObject(payload)) {
        throw new Error('Invalid reclassification payload.');
      }
      const category = assertCategory(payload.category);
      const applyAsRule = assertOptionalBoolean(payload.applyAsRule, 'applyAsRule') ?? true;
      return ok(reclassifyActivitySession(sessionId, category, applyAsRule));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('activity:clearHistory', () => {
    try {
      return ok(clearActivityHistory());
    } catch (err) {
      return fail(err);
    }
  });
}
