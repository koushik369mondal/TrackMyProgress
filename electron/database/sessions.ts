import { getDatabase } from './connection';
import { seedDefaultSubjects } from './migrations';

export type SessionStatus = 'running' | 'paused' | 'completed' | 'discarded';
export type PauseReason =
  | 'manual'
  | 'lock-screen'
  | 'suspend'
  | 'shutdown'
  | 'crash-recovery';

export interface SessionRecord {
  id: number;
  subject_id: number;
  subject_name: string;
  subject_color: string;
  subject_icon: string;
  subject_is_archived: boolean;
  start_time: string;
  end_time: string | null;
  duration_seconds: number;
  accumulated_ms: number;
  topic: string;
  notes: string;
  status: SessionStatus;
  last_resumed_at: string | null;
  last_heartbeat_at: string | null;
  paused_at: string | null;
  pause_reason: PauseReason | null;
  created_at: string;
  updated_at: string;
  elapsed_seconds: number;
  was_recovered?: boolean;
}

export interface SessionFilters {
  subjectId?: number | null;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  sortOrder?: 'newest' | 'oldest';
}

export interface WeeklyDayStat {
  date: string;
  label: string;
  fullLabel: string;
  totalSeconds: number;
  sessionCount: number;
  isToday: boolean;
}

export interface SubjectDistributionStat {
  subjectId: number;
  name: string;
  color: string;
  icon: string;
  totalSeconds: number;
  sessionCount: number;
  percentage: number;
}

export interface DashboardStatistics {
  totalStudySeconds: number;
  todayStudySeconds: number;
  completedSessions: number;
  activeSubjects: number;
  totalSubjects: number;
  weeklyActivity: WeeklyDayStat[];
  subjectDistribution: SubjectDistributionStat[];
  recentSessions: SessionRecord[];
}

interface RawSessionRow {
  id: number;
  subject_id: number;
  subject_name: string;
  subject_color: string;
  subject_icon: string;
  subject_is_archived: number;
  start_time: string;
  end_time: string | null;
  duration_seconds: number;
  accumulated_ms: number;
  topic: string;
  notes: string;
  status: SessionStatus;
  last_resumed_at: string | null;
  last_heartbeat_at: string | null;
  paused_at: string | null;
  pause_reason: PauseReason | null;
  created_at: string;
  updated_at: string;
}

// Tracks in-memory recovery state (cleared once user resumes, discards, or finishes)
let recoveredSessionId: number | null = null;
// Tracks whether a session is actively running so the heartbeat does zero DB work when idle
let runningSessionId: number | null = null;

function computeElapsedMs(row: {
  status: SessionStatus;
  duration_seconds: number;
  accumulated_ms: number;
  last_resumed_at: string | null;
}, referenceMs: number): number {
  const baseMs =
    typeof row.accumulated_ms === 'number' && row.accumulated_ms >= 0
      ? row.accumulated_ms
      : Math.max(0, row.duration_seconds * 1000);

  if (row.status === 'running' && row.last_resumed_at) {
    const resumedMs = Date.parse(row.last_resumed_at);
    if (!Number.isNaN(resumedMs) && referenceMs > resumedMs) {
      return baseMs + (referenceMs - resumedMs);
    }
  }
  return baseMs;
}

function mapSession(row: RawSessionRow, nowMs = Date.now()): SessionRecord {
  const elapsedMs = computeElapsedMs(row, nowMs);
  return {
    id: row.id,
    subject_id: row.subject_id,
    subject_name: row.subject_name,
    subject_color: row.subject_color,
    subject_icon: row.subject_icon,
    subject_is_archived: row.subject_is_archived === 1,
    start_time: row.start_time,
    end_time: row.end_time,
    duration_seconds: row.duration_seconds,
    accumulated_ms: row.accumulated_ms,
    topic: row.topic ?? '',
    notes: row.notes ?? '',
    status: row.status,
    last_resumed_at: row.last_resumed_at,
    last_heartbeat_at: row.last_heartbeat_at,
    paused_at: row.paused_at ?? null,
    pause_reason: row.pause_reason ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    elapsed_seconds: Math.floor(elapsedMs / 1000),
  };
}

const SESSION_SELECT_BASE = `
  SELECT
    sess.id,
    sess.subject_id,
    s.name AS subject_name,
    s.color AS subject_color,
    s.icon AS subject_icon,
    s.is_archived AS subject_is_archived,
    sess.start_time,
    sess.end_time,
    sess.duration_seconds,
    sess.accumulated_ms,
    sess.topic,
    sess.notes,
    sess.status,
    sess.last_resumed_at,
    sess.last_heartbeat_at,
    sess.paused_at,
    sess.pause_reason,
    sess.created_at,
    sess.updated_at
  FROM sessions sess
  INNER JOIN subjects s ON s.id = sess.subject_id
`;

export function hasRunningSession(): boolean {
  return runningSessionId !== null;
}

export function clearRecoveredFlag(): void {
  recoveredSessionId = null;
}

/**
 * Called once on Electron main process startup (NOT on renderer reloads).
 * Detects unfinished sessions left from a previous run/crash, freezes any running
 * session at its last known heartbeat so phantom offline hours are never counted,
 * and marks it so the UI prompts the user to Resume or Discard.
 */
export function recoverUnfinishedSessionsOnBoot(): SessionRecord | null {
  const db = getDatabase();
  const nowIso = new Date().toISOString();

  const tx = db.transaction(() => {
    const row = db
      .prepare(`${SESSION_SELECT_BASE} WHERE sess.status IN ('running', 'paused') LIMIT 1`)
      .get() as RawSessionRow | undefined;

    if (!row) {
      recoveredSessionId = null;
      runningSessionId = null;
      return null;
    }

    if (row.status === 'running') {
      // Use last_heartbeat_at when available so crashes never inflate study time overnight
      const referenceIso = row.last_heartbeat_at ?? row.last_resumed_at ?? nowIso;
      const referenceMs = Date.parse(referenceIso);
      const safeRefMs = Number.isNaN(referenceMs) ? Date.now() : referenceMs;
      const newAccumulatedMs = computeElapsedMs(row, safeRefMs);
      const newDurationSeconds = Math.floor(newAccumulatedMs / 1000);

      db.prepare(`
        UPDATE sessions
        SET status = 'paused',
            accumulated_ms = ?,
            duration_seconds = ?,
            last_resumed_at = NULL,
            last_heartbeat_at = NULL,
            paused_at = ?,
            pause_reason = 'crash-recovery',
            updated_at = ?
        WHERE id = ?
      `).run(newAccumulatedMs, newDurationSeconds, new Date(safeRefMs).toISOString(), nowIso, row.id);
    }

    recoveredSessionId = row.id;
    runningSessionId = null;

    const updated = db
      .prepare(`${SESSION_SELECT_BASE} WHERE sess.id = ?`)
      .get(row.id) as RawSessionRow | undefined;

    if (!updated) return null;
    const mapped = mapSession(updated);
    mapped.was_recovered = true;
    return mapped;
  });

  return tx.immediate();
}

/**
 * Lightweight heartbeat called every few seconds ONLY when a session is actively running.
 * Records last_heartbeat_at without modifying accumulated_ms or last_resumed_at so there is
 * zero drift and zero chance of double-counting elapsed time.
 */
export function checkpointRunningSession(): void {
  if (runningSessionId === null) return;
  const db = getDatabase();
  const nowIso = new Date().toISOString();
  const result = db
    .prepare(`UPDATE sessions SET last_heartbeat_at = ? WHERE id = ? AND status = 'running'`)
    .run(nowIso, runningSessionId);

  if (result.changes === 0) {
    runningSessionId = null;
  }
}

/**
 * Atomically and idempotently pauses the currently running study session due to a
 * system lifecycle event (screen lock, sleep, or shutdown).
 *
 * Returns `{ paused: false, session: null }` when no session is running or when
 * the session is already paused (preventing duplicate pause events and preserving
 * the original pause timestamp and accumulated duration).
 */
export function pauseActiveSessionForSystemEvent(
  reason: 'lock-screen' | 'suspend' | 'shutdown',
  referenceMs = Date.now()
): { paused: boolean; session: SessionRecord | null } {
  const db = getDatabase();
  const wallNowMs = Date.now();
  const safeNowMs = Number.isFinite(referenceMs) ? Math.min(referenceMs, wallNowMs) : wallNowMs;
  const nowIso = new Date(safeNowMs).toISOString();

  const tx = db.transaction(() => {
    const row = db
      .prepare(
        `SELECT id, status, duration_seconds, accumulated_ms, last_resumed_at FROM sessions WHERE status = 'running' LIMIT 1`
      )
      .get() as
      | {
          id: number;
          status: SessionStatus;
          duration_seconds: number;
          accumulated_ms: number;
          last_resumed_at: string | null;
        }
      | undefined;

    if (!row) {
      runningSessionId = null;
      return { paused: false, session: null };
    }

    const newAccumulatedMs = computeElapsedMs(row, safeNowMs);
    const newDurationSeconds = Math.floor(newAccumulatedMs / 1000);

    const updateRes = db
      .prepare(`
        UPDATE sessions
        SET status = 'paused',
            accumulated_ms = ?,
            duration_seconds = ?,
            last_resumed_at = NULL,
            last_heartbeat_at = NULL,
            paused_at = ?,
            pause_reason = ?,
            updated_at = ?
        WHERE id = ? AND status = 'running'
      `)
      .run(newAccumulatedMs, newDurationSeconds, nowIso, reason, nowIso, row.id);

    runningSessionId = null;

    if (updateRes.changes === 0) {
      return { paused: false, session: null };
    }

    const updated = db
      .prepare(`${SESSION_SELECT_BASE} WHERE sess.id = ?`)
      .get(row.id) as RawSessionRow | undefined;

    return {
      paused: true,
      session: updated ? mapSession(updated, safeNowMs) : null,
    };
  });

  return tx.immediate();
}

/**
 * Called during clean app shutdown (`before-quit` / `shutdown` / `session-end`).
 * Accurately persists the running session's elapsed duration and pauses it so
 * no study time is lost and closed-app time is never counted.
 */
export function pauseActiveSessionOnQuit(): void {
  pauseActiveSessionForSystemEvent('shutdown');
}

export function getActiveSession(): SessionRecord | null {
  const db = getDatabase();
  const row = db
    .prepare(`${SESSION_SELECT_BASE} WHERE sess.status IN ('running', 'paused') LIMIT 1`)
    .get() as RawSessionRow | undefined;

  if (!row) {
    runningSessionId = null;
    recoveredSessionId = null;
    return null;
  }

  if (row.status === 'running') {
    runningSessionId = row.id;
  } else {
    runningSessionId = null;
  }

  const mapped = mapSession(row);
  if (recoveredSessionId === row.id) {
    mapped.was_recovered = true;
  }
  return mapped;
}

export function getSessionById(id: number): SessionRecord | null {
  const db = getDatabase();
  const row = db
    .prepare(`${SESSION_SELECT_BASE} WHERE sess.id = ?`)
    .get(id) as RawSessionRow | undefined;
  return row ? mapSession(row) : null;
}

export function startSession(subjectId: number): SessionRecord {
  const db = getDatabase();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const tx = db.transaction(() => {
    const subject = db
      .prepare(`SELECT id, is_archived FROM subjects WHERE id = ?`)
      .get(subjectId) as { id: number; is_archived: number } | undefined;

    if (!subject) {
      throw new Error('Selected subject does not exist.');
    }
    if (subject.is_archived === 1) {
      throw new Error('Cannot start a session for an archived subject. Restore it first.');
    }

    const existingActive = db
      .prepare(`SELECT id, status FROM sessions WHERE status IN ('running', 'paused') LIMIT 1`)
      .get() as { id: number; status: SessionStatus } | undefined;

    if (existingActive) {
      throw new Error(
        'Another study session is already active. Pause, finish, or discard it before starting a new one.'
      );
    }

    const result = db
      .prepare(`
        INSERT INTO sessions (
          subject_id, start_time, end_time, duration_seconds, accumulated_ms,
          topic, notes, status, last_resumed_at, last_heartbeat_at, created_at, updated_at
        )
        VALUES (?, ?, NULL, 0, 0, '', '', 'running', ?, ?, ?, ?)
      `)
      .run(subjectId, nowIso, nowIso, nowIso, nowIso, nowIso);

    const newId = Number(result.lastInsertRowid);
    runningSessionId = newId;
    recoveredSessionId = null;

    const created = db
      .prepare(`${SESSION_SELECT_BASE} WHERE sess.id = ?`)
      .get(newId) as RawSessionRow;
    return mapSession(created, nowMs);
  });

  return tx.immediate();
}

export function pauseSession(sessionId: number, reason: PauseReason = 'manual'): SessionRecord {
  const db = getDatabase();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const tx = db.transaction(() => {
    const row = db
      .prepare(`SELECT id, status, duration_seconds, accumulated_ms, last_resumed_at FROM sessions WHERE id = ?`)
      .get(sessionId) as
      | {
          id: number;
          status: SessionStatus;
          duration_seconds: number;
          accumulated_ms: number;
          last_resumed_at: string | null;
        }
      | undefined;

    if (!row) {
      throw new Error('Study session not found.');
    }
    if (row.status === 'paused') {
      // Idempotent pause — preserve original pause metadata & elapsed duration
      const current = db
        .prepare(`${SESSION_SELECT_BASE} WHERE sess.id = ?`)
        .get(sessionId) as RawSessionRow;
      runningSessionId = null;
      return mapSession(current, nowMs);
    }
    if (row.status !== 'running') {
      throw new Error(`Cannot pause a session with status "${row.status}".`);
    }

    const newAccumulatedMs = computeElapsedMs(row, nowMs);
    const newDurationSeconds = Math.floor(newAccumulatedMs / 1000);

    db.prepare(`
      UPDATE sessions
      SET status = 'paused',
          accumulated_ms = ?,
          duration_seconds = ?,
          last_resumed_at = NULL,
          last_heartbeat_at = NULL,
          paused_at = ?,
          pause_reason = ?,
          updated_at = ?
      WHERE id = ?
    `).run(newAccumulatedMs, newDurationSeconds, nowIso, reason, nowIso, sessionId);

    runningSessionId = null;

    const updated = db
      .prepare(`${SESSION_SELECT_BASE} WHERE sess.id = ?`)
      .get(sessionId) as RawSessionRow;
    return mapSession(updated, nowMs);
  });

  return tx.immediate();
}

export function resumeSession(sessionId: number): SessionRecord {
  const db = getDatabase();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const tx = db.transaction(() => {
    const row = db
      .prepare(`SELECT id, status FROM sessions WHERE id = ?`)
      .get(sessionId) as { id: number; status: SessionStatus } | undefined;

    if (!row) {
      throw new Error('Study session not found.');
    }
    if (row.status === 'running') {
      // Idempotent resume
      const current = db
        .prepare(`${SESSION_SELECT_BASE} WHERE sess.id = ?`)
        .get(sessionId) as RawSessionRow;
      runningSessionId = sessionId;
      recoveredSessionId = null;
      return mapSession(current, nowMs);
    }
    if (row.status !== 'paused') {
      throw new Error(`Cannot resume a session with status "${row.status}".`);
    }

    const otherActive = db
      .prepare(`SELECT id FROM sessions WHERE status IN ('running', 'paused') AND id != ? LIMIT 1`)
      .get(sessionId) as { id: number } | undefined;
    if (otherActive) {
      throw new Error('Another active session already exists.');
    }

    db.prepare(`
      UPDATE sessions
      SET status = 'running',
          last_resumed_at = ?,
          last_heartbeat_at = ?,
          paused_at = NULL,
          pause_reason = NULL,
          updated_at = ?
      WHERE id = ?
    `).run(nowIso, nowIso, nowIso, sessionId);

    runningSessionId = sessionId;
    recoveredSessionId = null;

    const updated = db
      .prepare(`${SESSION_SELECT_BASE} WHERE sess.id = ?`)
      .get(sessionId) as RawSessionRow;
    return mapSession(updated, nowMs);
  });

  return tx.immediate();
}

export function stopSession(
  sessionId: number,
  notes: string,
  topic = ''
): SessionRecord {
  const db = getDatabase();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const tx = db.transaction(() => {
    const row = db
      .prepare(`SELECT id, status, duration_seconds, accumulated_ms, last_resumed_at FROM sessions WHERE id = ?`)
      .get(sessionId) as
      | {
          id: number;
          status: SessionStatus;
          duration_seconds: number;
          accumulated_ms: number;
          last_resumed_at: string | null;
        }
      | undefined;

    if (!row) {
      throw new Error('Study session not found.');
    }
    if (row.status !== 'running' && row.status !== 'paused') {
      throw new Error(`Session is already finalized with status "${row.status}".`);
    }

    const finalAccumulatedMs = computeElapsedMs(row, nowMs);
    const finalDurationSeconds = Math.floor(finalAccumulatedMs / 1000);

    db.prepare(`
      UPDATE sessions
      SET status = 'completed',
          end_time = ?,
          accumulated_ms = ?,
          duration_seconds = ?,
          topic = ?,
          notes = ?,
          last_resumed_at = NULL,
          last_heartbeat_at = NULL,
          paused_at = NULL,
          pause_reason = NULL,
          updated_at = ?
      WHERE id = ?
    `).run(
      nowIso,
      finalAccumulatedMs,
      finalDurationSeconds,
      topic.trim(),
      notes.trim(),
      nowIso,
      sessionId
    );

    if (runningSessionId === sessionId) runningSessionId = null;
    if (recoveredSessionId === sessionId) recoveredSessionId = null;

    const updated = db
      .prepare(`${SESSION_SELECT_BASE} WHERE sess.id = ?`)
      .get(sessionId) as RawSessionRow;
    return mapSession(updated, nowMs);
  });

  return tx.immediate();
}

export function discardSession(sessionId: number): { discardedId: number } {
  const db = getDatabase();

  const tx = db.transaction(() => {
    const row = db
      .prepare(`SELECT id, status FROM sessions WHERE id = ?`)
      .get(sessionId) as { id: number; status: SessionStatus } | undefined;

    if (!row) {
      throw new Error('Study session not found.');
    }
    if (row.status !== 'running' && row.status !== 'paused') {
      throw new Error('Only active or paused sessions can be discarded.');
    }

    db.prepare(`DELETE FROM sessions WHERE id = ?`).run(sessionId);

    if (runningSessionId === sessionId) runningSessionId = null;
    if (recoveredSessionId === sessionId) recoveredSessionId = null;

    return { discardedId: sessionId };
  });

  return tx.immediate();
}

function parseLocalDateBoundary(dateStr: string, endOfDay: boolean): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = endOfDay
    ? new Date(year, month, day, 23, 59, 59, 999)
    : new Date(year, month, day, 0, 0, 0, 0);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function getSessions(filters: SessionFilters = {}): SessionRecord[] {
  const db = getDatabase();
  const conditions: string[] = [`sess.status = 'completed'`];
  const params: Array<string | number> = [];

  if (typeof filters.subjectId === 'number' && filters.subjectId > 0) {
    conditions.push('sess.subject_id = ?');
    params.push(filters.subjectId);
  }

  if (filters.search && filters.search.trim().length > 0) {
    const pattern = `%${filters.search.trim()}%`;
    conditions.push('(s.name LIKE ? OR sess.topic LIKE ? OR sess.notes LIKE ?)');
    params.push(pattern, pattern, pattern);
  }

  if (filters.dateFrom) {
    const fromIso = parseLocalDateBoundary(filters.dateFrom, false);
    if (fromIso) {
      conditions.push('sess.start_time >= ?');
      params.push(fromIso);
    }
  }

  if (filters.dateTo) {
    const toIso = parseLocalDateBoundary(filters.dateTo, true);
    if (toIso) {
      conditions.push('sess.start_time <= ?');
      params.push(toIso);
    }
  }

  const orderDir = filters.sortOrder === 'oldest' ? 'ASC' : 'DESC';

  const sql = `
    ${SESSION_SELECT_BASE}
    WHERE ${conditions.join(' AND ')}
    ORDER BY sess.start_time ${orderDir}, sess.id ${orderDir}
  `;

  const rows = db.prepare(sql).all(...params) as RawSessionRow[];
  return rows.map((r) => mapSession(r));
}

export function updateSessionNotes(
  id: number,
  notes: string,
  topic?: string
): SessionRecord {
  const db = getDatabase();
  const existing = db.prepare(`SELECT id, topic FROM sessions WHERE id = ?`).get(id) as
    | { id: number; topic: string }
    | undefined;

  if (!existing) {
    throw new Error('Study session not found.');
  }

  const nextTopic = topic !== undefined ? topic.trim() : existing.topic;
  const nowIso = new Date().toISOString();

  db.prepare(`
    UPDATE sessions
    SET notes = ?, topic = ?, updated_at = ?
    WHERE id = ?
  `).run(notes.trim(), nextTopic, nowIso, id);

  const updated = db
    .prepare(`${SESSION_SELECT_BASE} WHERE sess.id = ?`)
    .get(id) as RawSessionRow;
  return mapSession(updated);
}

export function deleteSession(id: number): { deletedId: number } {
  const db = getDatabase();
  const existing = db
    .prepare(`SELECT id, status FROM sessions WHERE id = ?`)
    .get(id) as { id: number; status: SessionStatus } | undefined;

  if (!existing) {
    throw new Error('Study session not found.');
  }
  if (existing.status === 'running' || existing.status === 'paused') {
    throw new Error('Cannot delete an active session from history. Discard or stop it from the timer.');
  }

  db.prepare(`DELETE FROM sessions WHERE id = ?`).run(id);
  return { deletedId: id };
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDashboardStatistics(): DashboardStatistics {
  const db = getDatabase();
  const now = new Date();
  const todayKey = toLocalDateKey(now);

  // Local calendar boundaries for Today
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  // Current week: Monday to Sunday in local calendar time
  const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + diffToMonday,
    0,
    0,
    0,
    0
  );
  const weekEnd = new Date(
    weekStart.getFullYear(),
    weekStart.getMonth(),
    weekStart.getDate() + 6,
    23,
    59,
    59,
    999
  );

  // Aggregate totals
  const totals = db
    .prepare(`
      SELECT
        COALESCE(SUM(duration_seconds), 0) AS total_seconds,
        COUNT(*) AS completed_sessions
      FROM sessions
      WHERE status = 'completed'
    `)
    .get() as { total_seconds: number; completed_sessions: number };

  const todayRow = db
    .prepare(`
      SELECT COALESCE(SUM(duration_seconds), 0) AS today_seconds
      FROM sessions
      WHERE status = 'completed'
        AND start_time >= ?
        AND start_time <= ?
    `)
    .get(todayStart.toISOString(), todayEnd.toISOString()) as { today_seconds: number };

  const subjectCounts = db
    .prepare(`
      SELECT
        SUM(CASE WHEN is_archived = 0 THEN 1 ELSE 0 END) AS active_count,
        COUNT(*) AS total_count
      FROM subjects
    `)
    .get() as { active_count: number | null; total_count: number };

  // Fetch current week completed sessions and bucket by LOCAL calendar date
  const weekRows = db
    .prepare(`
      SELECT start_time, duration_seconds
      FROM sessions
      WHERE status = 'completed'
        AND start_time >= ?
        AND start_time <= ?
    `)
    .all(weekStart.toISOString(), weekEnd.toISOString()) as Array<{
    start_time: string;
    duration_seconds: number;
  }>;

  const dayBuckets = new Map<string, { totalSeconds: number; sessionCount: number }>();
  for (const row of weekRows) {
    const dt = new Date(row.start_time);
    const key = toLocalDateKey(dt);
    const prev = dayBuckets.get(key) ?? { totalSeconds: 0, sessionCount: 0 };
    prev.totalSeconds += row.duration_seconds;
    prev.sessionCount += 1;
    dayBuckets.set(key, prev);
  }

  const weekdayShort = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
  const fullDateFmt = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const weeklyActivity: WeeklyDayStat[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i);
    const key = toLocalDateKey(d);
    const bucket = dayBuckets.get(key) ?? { totalSeconds: 0, sessionCount: 0 };
    weeklyActivity.push({
      date: key,
      label: weekdayShort.format(d),
      fullLabel: fullDateFmt.format(d),
      totalSeconds: bucket.totalSeconds,
      sessionCount: bucket.sessionCount,
      isToday: key === todayKey,
    });
  }

  // Subject distribution (all completed sessions grouped by subject)
  const distRows = db
    .prepare(`
      SELECT
        s.id AS subject_id,
        s.name,
        s.color,
        s.icon,
        COALESCE(SUM(sess.duration_seconds), 0) AS total_seconds,
        COUNT(sess.id) AS session_count
      FROM subjects s
      INNER JOIN sessions sess ON sess.subject_id = s.id AND sess.status = 'completed'
      GROUP BY s.id
      HAVING total_seconds > 0
      ORDER BY total_seconds DESC, s.name ASC
    `)
    .all() as Array<{
    subject_id: number;
    name: string;
    color: string;
    icon: string;
    total_seconds: number;
    session_count: number;
  }>;

  const grandTotal = distRows.reduce((acc, r) => acc + r.total_seconds, 0);
  const subjectDistribution: SubjectDistributionStat[] = distRows.map((r) => ({
    subjectId: r.subject_id,
    name: r.name,
    color: r.color,
    icon: r.icon,
    totalSeconds: r.total_seconds,
    sessionCount: r.session_count,
    percentage: grandTotal > 0 ? Math.round((r.total_seconds / grandTotal) * 1000) / 10 : 0,
  }));

  // Latest 5 completed sessions
  const recentRows = db
    .prepare(`
      ${SESSION_SELECT_BASE}
      WHERE sess.status = 'completed'
      ORDER BY sess.start_time DESC, sess.id DESC
      LIMIT 5
    `)
    .all() as RawSessionRow[];

  return {
    totalStudySeconds: totals.total_seconds,
    todayStudySeconds: todayRow.today_seconds,
    completedSessions: totals.completed_sessions,
    activeSubjects: subjectCounts.active_count ?? 0,
    totalSubjects: subjectCounts.total_count ?? 0,
    weeklyActivity,
    subjectDistribution,
    recentSessions: recentRows.map((r) => mapSession(r)),
  };
}

export function getAllSessionsForCsv(): SessionRecord[] {
  return getSessions({ sortOrder: 'newest' });
}

export function resetAllData(): { subjectCount: number; sessionCount: number } {
  const db = getDatabase();

  const tx = db.transaction(() => {
    db.prepare(`DELETE FROM sessions`).run();
    db.prepare(`DELETE FROM subjects`).run();
    db.prepare(`DELETE FROM app_meta WHERE key = 'default_subjects_seeded'`).run();
    runningSessionId = null;
    recoveredSessionId = null;
  });

  tx.immediate();
  seedDefaultSubjects(db);

  const subjectCount = (
    db.prepare(`SELECT COUNT(*) AS count FROM subjects`).get() as { count: number }
  ).count;
  return { subjectCount, sessionCount: 0 };
}
