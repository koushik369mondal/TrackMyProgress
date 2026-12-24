import { getDatabase } from './connection';
import type { ActivityCategory } from './schema';

export type RuleSource = 'user' | 'default' | 'auto';
export type ClassificationSource =
  | 'user_website'
  | 'user_app'
  | 'default_website'
  | 'default_app'
  | 'unknown';
export type DetectionMethod = 'uia_url' | 'ax_url' | 'window_title' | 'app_only';

export interface ActivitySettings {
  trackingEnabled: boolean;
  idleThresholdSeconds: number;
  excludePrivateBrowsing: boolean;
  storeDomainsOnly: boolean;
  storeWindowTitles: boolean;
  pollIntervalMs: number;
}

export interface TrackedApplicationRecord {
  id: number;
  process_name: string;
  display_name: string;
  executable_path: string;
  bundle_id: string;
  category: ActivityCategory;
  rule_source: RuleSource;
  is_excluded: boolean;
  total_seconds: number;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TrackedWebsiteRecord {
  id: number;
  domain: string;
  display_name: string;
  category: ActivityCategory;
  rule_source: RuleSource;
  is_excluded: boolean;
  total_seconds: number;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivitySessionRecord {
  id: number;
  application_id: number | null;
  website_id: number | null;
  app_name: string;
  process_name: string;
  window_title: string;
  domain: string | null;
  category: ActivityCategory;
  classification_source: ClassificationSource;
  detection_method: DetectionMethod;
  is_browser: boolean;
  is_private: boolean;
  start_time: string;
  end_time: string;
  duration_seconds: number;
  created_at: string;
}

export interface ActivityEventRecord {
  id: number;
  event_type: string;
  app_name: string | null;
  process_name: string | null;
  domain: string | null;
  window_title: string | null;
  details: string;
  occurred_at: string;
}

export interface ActivitySummaryItem {
  key: string;
  label: string;
  category: ActivityCategory;
  totalSeconds: number;
  sessionCount: number;
  detectionMethod?: string;
}

export interface ActivityDashboardData {
  date: string;
  totalSeconds: number;
  productiveSeconds: number;
  distractingSeconds: number;
  neutralSeconds: number;
  unknownSeconds: number;
  focusScore: number;
  appSwitches: number;
  tabSwitches: number;
  idleSeconds: number;
  topApplications: ActivitySummaryItem[];
  topWebsites: ActivitySummaryItem[];
  recentSessions: ActivitySessionRecord[];
  recentEvents: ActivityEventRecord[];
}

export interface ClassificationResult {
  category: ActivityCategory;
  source: ClassificationSource;
  isExcluded: boolean;
  applicationId: number;
  websiteId: number | null;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalDayBoundsIso(dateStr?: string): { date: string; startIso: string; endIso: string } {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();
  let day = now.getDate();

  if (dateStr) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    if (match) {
      year = Number(match[1]);
      month = Number(match[2]) - 1;
      day = Number(match[3]);
    }
  }

  const start = new Date(year, month, day, 0, 0, 0, 0);
  const end = new Date(year, month, day, 23, 59, 59, 999);
  return {
    date: toLocalDateKey(start),
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

/**
 * Extracts only the normalized lowercase domain (no path, query params, or fragments)
 * so sensitive full URLs are never stored by default.
 */
export function extractDomainFromUrl(rawUrl: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('about:') || lower.startsWith('data:') || lower.startsWith('javascript:')) {
    return null;
  }

  try {
    const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
    const normalized = hasScheme ? trimmed : `https://${trimmed}`;
    const parsed = new URL(normalized);

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }

    let host = parsed.hostname.toLowerCase();
    if (!host) return null;
    if (host.startsWith('www.')) {
      host = host.slice(4);
    }
    if (host === 'newtab' || host === 'extensions' || host === 'settings') {
      return null;
    }
    return host;
  } catch {
    return null;
  }
}

export function getActivitySettings(): ActivitySettings {
  const db = getDatabase();
  const rows = db.prepare(`SELECT key, value FROM activity_settings`).all() as Array<{
    key: string;
    value: string;
  }>;
  const map = new Map(rows.map((r) => [r.key, r.value]));

  const parseIntClamped = (key: string, fallback: number, min: number, max: number) => {
    const raw = Number(map.get(key));
    if (!Number.isFinite(raw)) return fallback;
    return Math.min(max, Math.max(min, Math.round(raw)));
  };

  return {
    trackingEnabled: map.get('tracking_enabled') === 'true',
    idleThresholdSeconds: parseIntClamped('idle_threshold_seconds', 180, 30, 3600),
    excludePrivateBrowsing: map.get('exclude_private_browsing') !== 'false',
    storeDomainsOnly: map.get('store_domains_only') !== 'false',
    storeWindowTitles: map.get('store_window_titles') !== 'false',
    pollIntervalMs: parseIntClamped('poll_interval_ms', 1500, 500, 10000),
  };
}

export function updateActivitySettings(partial: Partial<ActivitySettings>): ActivitySettings {
  const db = getDatabase();
  const now = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT INTO activity_settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `);

  const tx = db.transaction(() => {
    if (partial.trackingEnabled !== undefined) {
      upsert.run('tracking_enabled', String(Boolean(partial.trackingEnabled)), now);
    }
    if (partial.idleThresholdSeconds !== undefined) {
      const val = Math.min(3600, Math.max(30, Math.round(partial.idleThresholdSeconds)));
      upsert.run('idle_threshold_seconds', String(val), now);
    }
    if (partial.excludePrivateBrowsing !== undefined) {
      upsert.run('exclude_private_browsing', String(Boolean(partial.excludePrivateBrowsing)), now);
    }
    if (partial.storeDomainsOnly !== undefined) {
      upsert.run('store_domains_only', String(Boolean(partial.storeDomainsOnly)), now);
    }
    if (partial.storeWindowTitles !== undefined) {
      upsert.run('store_window_titles', String(Boolean(partial.storeWindowTitles)), now);
    }
    if (partial.pollIntervalMs !== undefined) {
      const val = Math.min(10000, Math.max(500, Math.round(partial.pollIntervalMs)));
      upsert.run('poll_interval_ms', String(val), now);
    }
  });

  tx();
  return getActivitySettings();
}

export function upsertTrackedApplication(input: {
  processName: string;
  displayName: string;
  executablePath?: string;
  bundleId?: string;
}): TrackedApplicationRecord {
  const db = getDatabase();
  const processName = input.processName.trim().toLowerCase() || 'unknown';
  const displayName = input.displayName.trim() || processName;
  const executablePath = (input.executablePath ?? '').trim();
  const bundleId = (input.bundleId ?? '').trim();
  const now = new Date().toISOString();

  const existing = db
    .prepare(`SELECT * FROM tracked_applications WHERE process_name = ? COLLATE NOCASE`)
    .get(processName) as {
      id: number;
      process_name: string;
      display_name: string;
      executable_path: string;
      bundle_id: string;
      category: ActivityCategory;
      rule_source: RuleSource;
      is_excluded: number;
      total_seconds: number;
      last_seen_at: string | null;
      created_at: string;
      updated_at: string;
    } | undefined;

  if (existing) {
    if (
      (executablePath && !existing.executable_path) ||
      (bundleId && !existing.bundle_id)
    ) {
      db.prepare(`
        UPDATE tracked_applications
        SET executable_path = COALESCE(NULLIF(executable_path, ''), ?),
            bundle_id = COALESCE(NULLIF(bundle_id, ''), ?),
            updated_at = ?
        WHERE id = ?
      `).run(executablePath, bundleId, now, existing.id);
    }
    return {
      ...existing,
      executable_path: existing.executable_path || executablePath,
      bundle_id: existing.bundle_id || bundleId,
      is_excluded: existing.is_excluded === 1,
    };
  }

  const res = db
    .prepare(`
      INSERT INTO tracked_applications (
        process_name, display_name, executable_path, bundle_id, category,
        rule_source, is_excluded, total_seconds, last_seen_at, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, 'unknown', 'auto', 0, 0, ?, ?, ?)
    `)
    .run(processName, displayName, executablePath, bundleId, now, now, now);

  return {
    id: Number(res.lastInsertRowid),
    process_name: processName,
    display_name: displayName,
    executable_path: executablePath,
    bundle_id: bundleId,
    category: 'unknown',
    rule_source: 'auto',
    is_excluded: false,
    total_seconds: 0,
    last_seen_at: now,
    created_at: now,
    updated_at: now,
  };
}

export function upsertTrackedWebsite(domainInput: string, displayName?: string): TrackedWebsiteRecord {
  const db = getDatabase();
  const domain = domainInput.trim().toLowerCase().replace(/^www\./, '');
  const now = new Date().toISOString();

  const existing = db
    .prepare(`SELECT * FROM tracked_websites WHERE domain = ? COLLATE NOCASE`)
    .get(domain) as {
      id: number;
      domain: string;
      display_name: string;
      category: ActivityCategory;
      rule_source: RuleSource;
      is_excluded: number;
      total_seconds: number;
      last_seen_at: string | null;
      created_at: string;
      updated_at: string;
    } | undefined;

  if (existing) {
    return {
      ...existing,
      is_excluded: existing.is_excluded === 1,
    };
  }

  const label = (displayName ?? domain).trim() || domain;
  const res = db
    .prepare(`
      INSERT INTO tracked_websites (
        domain, display_name, category, rule_source, is_excluded,
        total_seconds, last_seen_at, created_at, updated_at
      )
      VALUES (?, ?, 'unknown', 'auto', 0, 0, ?, ?, ?)
    `)
    .run(domain, label, now, now, now);

  return {
    id: Number(res.lastInsertRowid),
    domain,
    display_name: label,
    category: 'unknown',
    rule_source: 'auto',
    is_excluded: false,
    total_seconds: 0,
    last_seen_at: now,
    created_at: now,
    updated_at: now,
  };
}

/**
 * Classifies activity using strict 5-tier priority:
 *   1. User-defined website rule
 *   2. User-defined application rule
 *   3. Default website rule
 *   4. Default application rule
 *   5. Unknown
 */
export function resolveClassification(input: {
  processName: string;
  appName: string;
  executablePath?: string;
  bundleId?: string;
  domain?: string | null;
}): ClassificationResult {
  const app = upsertTrackedApplication({
    processName: input.processName,
    displayName: input.appName,
    executablePath: input.executablePath,
    bundleId: input.bundleId,
  });

  const website = input.domain ? upsertTrackedWebsite(input.domain) : null;
  const isExcluded = app.is_excluded || Boolean(website?.is_excluded);

  // 1. User-defined website rule
  if (website && website.rule_source === 'user' && website.category !== 'unknown') {
    return {
      category: website.category,
      source: 'user_website',
      isExcluded,
      applicationId: app.id,
      websiteId: website.id,
    };
  }

  // 2. User-defined application rule
  if (app.rule_source === 'user' && app.category !== 'unknown') {
    return {
      category: app.category,
      source: 'user_app',
      isExcluded,
      applicationId: app.id,
      websiteId: website?.id ?? null,
    };
  }

  // 3. Default website rule
  if (website && website.rule_source === 'default' && website.category !== 'unknown') {
    return {
      category: website.category,
      source: 'default_website',
      isExcluded,
      applicationId: app.id,
      websiteId: website.id,
    };
  }

  // 4. Default application rule
  if (app.rule_source === 'default' && app.category !== 'unknown') {
    return {
      category: app.category,
      source: 'default_app',
      isExcluded,
      applicationId: app.id,
      websiteId: website?.id ?? null,
    };
  }

  // 5. Unknown
  return {
    category: 'unknown',
    source: 'unknown',
    isExcluded,
    applicationId: app.id,
    websiteId: website?.id ?? null,
  };
}

export function persistActivityInterval(input: {
  existingId: number | null;
  previousDurationSeconds: number;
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
  startTime: string;
  endTime: string;
  durationSeconds: number;
}): number {
  const db = getDatabase();
  const safeDuration = Math.max(0, Math.round(input.durationSeconds));
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    if (input.existingId !== null) {
      const delta = Math.max(0, safeDuration - input.previousDurationSeconds);
      db.prepare(`
        UPDATE activity_sessions
        SET end_time = ?,
            duration_seconds = ?,
            window_title = ?,
            category = ?,
            classification_source = ?,
            detection_method = ?
        WHERE id = ?
      `).run(
        input.endTime,
        safeDuration,
        input.windowTitle,
        input.category,
        input.classificationSource,
        input.detectionMethod,
        input.existingId
      );

      if (delta > 0) {
        db.prepare(`
          UPDATE tracked_applications
          SET total_seconds = total_seconds + ?, last_seen_at = ?, updated_at = ?
          WHERE id = ?
        `).run(delta, input.endTime, now, input.applicationId);

        if (input.websiteId !== null) {
          db.prepare(`
            UPDATE tracked_websites
            SET total_seconds = total_seconds + ?, last_seen_at = ?, updated_at = ?
            WHERE id = ?
          `).run(delta, input.endTime, now, input.websiteId);
        }
      }

      return input.existingId;
    }

    const res = db
      .prepare(`
        INSERT INTO activity_sessions (
          application_id, website_id, app_name, process_name, window_title, domain,
          category, classification_source, detection_method, is_browser, is_private,
          start_time, end_time, duration_seconds, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        input.applicationId,
        input.websiteId,
        input.appName,
        input.processName,
        input.windowTitle,
        input.domain,
        input.category,
        input.classificationSource,
        input.detectionMethod,
        input.isBrowser ? 1 : 0,
        input.isPrivate ? 1 : 0,
        input.startTime,
        input.endTime,
        safeDuration,
        now
      );

    if (safeDuration > 0) {
      db.prepare(`
        UPDATE tracked_applications
        SET total_seconds = total_seconds + ?, last_seen_at = ?, updated_at = ?
        WHERE id = ?
      `).run(safeDuration, input.endTime, now, input.applicationId);

      if (input.websiteId !== null) {
        db.prepare(`
          UPDATE tracked_websites
          SET total_seconds = total_seconds + ?, last_seen_at = ?, updated_at = ?
          WHERE id = ?
        `).run(safeDuration, input.endTime, now, input.websiteId);
      }
    }

    return Number(res.lastInsertRowid);
  });

  return tx.immediate();
}

export function logActivityEvent(input: {
  eventType: string;
  appName?: string | null;
  processName?: string | null;
  domain?: string | null;
  windowTitle?: string | null;
  details?: string;
  occurredAt?: string;
}): void {
  const db = getDatabase();
  db.prepare(`
    INSERT INTO activity_events (event_type, app_name, process_name, domain, window_title, details, occurred_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    input.eventType,
    input.appName ?? null,
    input.processName ?? null,
    input.domain ?? null,
    input.windowTitle ?? null,
    input.details ?? '',
    input.occurredAt ?? new Date().toISOString()
  );
}

export function getTrackedApplications(): TrackedApplicationRecord[] {
  const db = getDatabase();
  const rows = db
    .prepare(`
      SELECT * FROM tracked_applications
      ORDER BY total_seconds DESC, rule_source ASC, display_name ASC
    `)
    .all() as Array<{
    id: number;
    process_name: string;
    display_name: string;
    executable_path: string;
    bundle_id: string;
    category: ActivityCategory;
    rule_source: RuleSource;
    is_excluded: number;
    total_seconds: number;
    last_seen_at: string | null;
    created_at: string;
    updated_at: string;
  }>;

  return rows.map((r) => ({ ...r, is_excluded: r.is_excluded === 1 }));
}

export function getTrackedWebsites(): TrackedWebsiteRecord[] {
  const db = getDatabase();
  const rows = db
    .prepare(`
      SELECT * FROM tracked_websites
      ORDER BY total_seconds DESC, rule_source ASC, domain ASC
    `)
    .all() as Array<{
    id: number;
    domain: string;
    display_name: string;
    category: ActivityCategory;
    rule_source: RuleSource;
    is_excluded: number;
    total_seconds: number;
    last_seen_at: string | null;
    created_at: string;
    updated_at: string;
  }>;

  return rows.map((r) => ({ ...r, is_excluded: r.is_excluded === 1 }));
}

export function updateApplicationRule(
  id: number,
  updates: { category?: ActivityCategory; isExcluded?: boolean }
): TrackedApplicationRecord {
  const db = getDatabase();
  const now = new Date().toISOString();
  const existing = db
    .prepare(`SELECT * FROM tracked_applications WHERE id = ?`)
    .get(id) as {
      id: number;
      process_name: string;
      display_name: string;
      executable_path: string;
      bundle_id: string;
      category: ActivityCategory;
      rule_source: RuleSource;
      is_excluded: number;
      total_seconds: number;
      last_seen_at: string | null;
      created_at: string;
      updated_at: string;
    } | undefined;

  if (!existing) throw new Error('Application rule not found.');

  const nextCategory = updates.category ?? existing.category;
  const nextSource: RuleSource = updates.category !== undefined ? 'user' : existing.rule_source;
  const nextExcluded = updates.isExcluded !== undefined ? (updates.isExcluded ? 1 : 0) : existing.is_excluded;

  db.prepare(`
    UPDATE tracked_applications
    SET category = ?, rule_source = ?, is_excluded = ?, updated_at = ?
    WHERE id = ?
  `).run(nextCategory, nextSource, nextExcluded, now, id);

  return {
    ...existing,
    category: nextCategory,
    rule_source: nextSource,
    is_excluded: nextExcluded === 1,
    updated_at: now,
  };
}

export function updateWebsiteRule(
  id: number,
  updates: { category?: ActivityCategory; isExcluded?: boolean }
): TrackedWebsiteRecord {
  const db = getDatabase();
  const now = new Date().toISOString();
  const existing = db
    .prepare(`SELECT * FROM tracked_websites WHERE id = ?`)
    .get(id) as {
      id: number;
      domain: string;
      display_name: string;
      category: ActivityCategory;
      rule_source: RuleSource;
      is_excluded: number;
      total_seconds: number;
      last_seen_at: string | null;
      created_at: string;
      updated_at: string;
    } | undefined;

  if (!existing) throw new Error('Website rule not found.');

  const nextCategory = updates.category ?? existing.category;
  const nextSource: RuleSource = updates.category !== undefined ? 'user' : existing.rule_source;
  const nextExcluded = updates.isExcluded !== undefined ? (updates.isExcluded ? 1 : 0) : existing.is_excluded;

  db.prepare(`
    UPDATE tracked_websites
    SET category = ?, rule_source = ?, is_excluded = ?, updated_at = ?
    WHERE id = ?
  `).run(nextCategory, nextSource, nextExcluded, now, id);

  return {
    ...existing,
    category: nextCategory,
    rule_source: nextSource,
    is_excluded: nextExcluded === 1,
    updated_at: now,
  };
}

export function addOrUpdateCustomWebsiteRule(
  domainInput: string,
  category: ActivityCategory,
  isExcluded = false
): TrackedWebsiteRecord {
  const domain = extractDomainFromUrl(domainInput) ?? domainInput.trim().toLowerCase();
  if (!domain || !domain.includes('.')) {
    throw new Error('Please enter a valid domain name (e.g., leetcode.com).');
  }
  const web = upsertTrackedWebsite(domain, domain);
  return updateWebsiteRule(web.id, { category, isExcluded });
}

export function reclassifyActivitySession(
  sessionId: number,
  category: ActivityCategory,
  applyAsRule = true
): ActivitySessionRecord {
  const db = getDatabase();
  const row = db
    .prepare(`SELECT * FROM activity_sessions WHERE id = ?`)
    .get(sessionId) as {
      id: number;
      application_id: number | null;
      website_id: number | null;
      app_name: string;
      process_name: string;
      window_title: string;
      domain: string | null;
      category: ActivityCategory;
      classification_source: ClassificationSource;
      detection_method: DetectionMethod;
      is_browser: number;
      is_private: number;
      start_time: string;
      end_time: string;
      duration_seconds: number;
      created_at: string;
    } | undefined;

  if (!row) throw new Error('Activity session not found.');

  let nextSource: ClassificationSource = row.classification_source;
  if (applyAsRule) {
    if (row.website_id !== null && row.domain) {
      updateWebsiteRule(row.website_id, { category });
      nextSource = 'user_website';
    } else if (row.application_id !== null) {
      updateApplicationRule(row.application_id, { category });
      nextSource = 'user_app';
    }
  } else {
    nextSource = row.domain ? 'user_website' : 'user_app';
  }

  db.prepare(`
    UPDATE activity_sessions
    SET category = ?, classification_source = ?
    WHERE id = ?
  `).run(category, nextSource, sessionId);

  return {
    ...row,
    category,
    classification_source: nextSource,
    is_browser: row.is_browser === 1,
    is_private: row.is_private === 1,
  };
}

export function getActivityDashboard(dateStr?: string): ActivityDashboardData {
  const db = getDatabase();
  const { date, startIso, endIso } = getLocalDayBoundsIso(dateStr);

  const catRows = db
    .prepare(`
      SELECT category, COALESCE(SUM(duration_seconds), 0) AS total_seconds
      FROM activity_sessions
      WHERE start_time >= ? AND start_time <= ?
      GROUP BY category
    `)
    .all(startIso, endIso) as Array<{ category: ActivityCategory; total_seconds: number }>;

  let productiveSeconds = 0;
  let distractingSeconds = 0;
  let neutralSeconds = 0;
  let unknownSeconds = 0;
  for (const r of catRows) {
    if (r.category === 'productive') productiveSeconds += r.total_seconds;
    else if (r.category === 'distracting') distractingSeconds += r.total_seconds;
    else if (r.category === 'neutral') neutralSeconds += r.total_seconds;
    else unknownSeconds += r.total_seconds;
  }

  const totalSeconds = productiveSeconds + distractingSeconds + neutralSeconds + unknownSeconds;
  const focusDenom = productiveSeconds + distractingSeconds;
  const focusScore = focusDenom > 0 ? Math.round((productiveSeconds / focusDenom) * 100) : 0;

  const topAppsRaw = db
    .prepare(`
      SELECT
        process_name AS key,
        MAX(app_name) AS label,
        category,
        SUM(duration_seconds) AS total_seconds,
        COUNT(*) AS session_count
      FROM activity_sessions
      WHERE start_time >= ? AND start_time <= ?
      GROUP BY process_name
      ORDER BY total_seconds DESC
      LIMIT 8
    `)
    .all(startIso, endIso) as Array<{
    key: string;
    label: string;
    category: ActivityCategory;
    total_seconds: number;
    session_count: number;
  }>;

  const topWebRaw = db
    .prepare(`
      SELECT
        domain AS key,
        domain AS label,
        category,
        SUM(duration_seconds) AS total_seconds,
        COUNT(*) AS session_count,
        MAX(detection_method) AS detection_method
      FROM activity_sessions
      WHERE start_time >= ? AND start_time <= ?
        AND domain IS NOT NULL AND domain != ''
      GROUP BY domain
      ORDER BY total_seconds DESC
      LIMIT 8
    `)
    .all(startIso, endIso) as Array<{
    key: string;
    label: string;
    category: ActivityCategory;
    total_seconds: number;
    session_count: number;
    detection_method: string;
  }>;

  const recentRaw = db
    .prepare(`
      SELECT * FROM activity_sessions
      WHERE start_time >= ? AND start_time <= ?
      ORDER BY start_time DESC, id DESC
      LIMIT 25
    `)
    .all(startIso, endIso) as Array<{
    id: number;
    application_id: number | null;
    website_id: number | null;
    app_name: string;
    process_name: string;
    window_title: string;
    domain: string | null;
    category: ActivityCategory;
    classification_source: ClassificationSource;
    detection_method: DetectionMethod;
    is_browser: number;
    is_private: number;
    start_time: string;
    end_time: string;
    duration_seconds: number;
    created_at: string;
  }>;

  const eventCounts = db
    .prepare(`
      SELECT event_type, COUNT(*) AS cnt
      FROM activity_events
      WHERE occurred_at >= ? AND occurred_at <= ?
      GROUP BY event_type
    `)
    .all(startIso, endIso) as Array<{ event_type: string; cnt: number }>;

  const countMap = new Map(eventCounts.map((e) => [e.event_type, e.cnt]));

  const recentEvents = db
    .prepare(`
      SELECT * FROM activity_events
      WHERE occurred_at >= ? AND occurred_at <= ?
      ORDER BY occurred_at DESC, id DESC
      LIMIT 20
    `)
    .all(startIso, endIso) as ActivityEventRecord[];

  // Approximate idle seconds logged today from idle_end event details
  const idleEvents = db
    .prepare(`
      SELECT details FROM activity_events
      WHERE event_type = 'idle_end' AND occurred_at >= ? AND occurred_at <= ?
    `)
    .all(startIso, endIso) as Array<{ details: string }>;
  let idleSeconds = 0;
  for (const ev of idleEvents) {
    const match = /(\d+)s/.exec(ev.details);
    if (match) idleSeconds += Number(match[1]);
  }

  return {
    date,
    totalSeconds,
    productiveSeconds,
    distractingSeconds,
    neutralSeconds,
    unknownSeconds,
    focusScore,
    appSwitches: countMap.get('app_switch') ?? 0,
    tabSwitches: countMap.get('tab_switch') ?? 0,
    idleSeconds,
    topApplications: topAppsRaw.map((r) => ({
      key: r.key,
      label: r.label,
      category: r.category,
      totalSeconds: r.total_seconds,
      sessionCount: r.session_count,
    })),
    topWebsites: topWebRaw.map((r) => ({
      key: r.key,
      label: r.label,
      category: r.category,
      totalSeconds: r.total_seconds,
      sessionCount: r.session_count,
      detectionMethod: r.detection_method,
    })),
    recentSessions: recentRaw.map((r) => ({
      ...r,
      is_browser: r.is_browser === 1,
      is_private: r.is_private === 1,
    })),
    recentEvents,
  };
}

export function clearActivityHistory(): { deletedSessions: number; deletedEvents: number } {
  const db = getDatabase();
  const tx = db.transaction(() => {
    const sCount = (
      db.prepare(`SELECT COUNT(*) AS cnt FROM activity_sessions`).get() as { cnt: number }
    ).cnt;
    const eCount = (
      db.prepare(`SELECT COUNT(*) AS cnt FROM activity_events`).get() as { cnt: number }
    ).cnt;

    db.prepare(`DELETE FROM activity_sessions`).run();
    db.prepare(`DELETE FROM activity_events`).run();
    db.prepare(`UPDATE tracked_applications SET total_seconds = 0, last_seen_at = NULL`).run();
    db.prepare(`UPDATE tracked_websites SET total_seconds = 0, last_seen_at = NULL`).run();

    return { deletedSessions: sCount, deletedEvents: eCount };
  });

  return tx.immediate();
}
