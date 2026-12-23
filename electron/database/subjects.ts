import { getDatabase } from './connection';

export interface SubjectRecord {
  id: number;
  name: string;
  description: string;
  color: string;
  icon: string;
  created_at: string;
  updated_at: string;
  is_archived: boolean;
  total_seconds: number;
  session_count: number;
}

export interface CreateSubjectInput {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
}

export interface UpdateSubjectInput {
  name?: string;
  description?: string;
  color?: string;
  icon?: string;
  is_archived?: boolean;
}

interface RawSubjectRow {
  id: number;
  name: string;
  description: string;
  color: string;
  icon: string;
  created_at: string;
  updated_at: string;
  is_archived: number;
  total_seconds?: number;
  session_count?: number;
}

function mapSubject(row: RawSubjectRow): SubjectRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    color: row.color ?? '#3B82F6',
    icon: row.icon ?? 'BookOpen',
    created_at: row.created_at,
    updated_at: row.updated_at,
    is_archived: row.is_archived === 1,
    total_seconds: row.total_seconds ?? 0,
    session_count: row.session_count ?? 0,
  };
}

export function getAllSubjects(includeArchived = true): SubjectRecord[] {
  const db = getDatabase();
  const whereClause = includeArchived ? '' : 'WHERE s.is_archived = 0';

  const stmt = db.prepare(`
    SELECT
      s.id,
      s.name,
      s.description,
      s.color,
      s.icon,
      s.created_at,
      s.updated_at,
      s.is_archived,
      COALESCE(SUM(CASE WHEN sess.status = 'completed' THEN sess.duration_seconds ELSE 0 END), 0) AS total_seconds,
      COALESCE(SUM(CASE WHEN sess.status = 'completed' THEN 1 ELSE 0 END), 0) AS session_count
    FROM subjects s
    LEFT JOIN sessions sess ON sess.subject_id = s.id
    ${whereClause}
    GROUP BY s.id
    ORDER BY s.is_archived ASC, s.created_at ASC, s.id ASC
  `);

  const rows = stmt.all() as RawSubjectRow[];
  return rows.map(mapSubject);
}

export function getSubjectById(id: number): SubjectRecord | null {
  const db = getDatabase();
  const stmt = db.prepare(`
    SELECT
      s.id,
      s.name,
      s.description,
      s.color,
      s.icon,
      s.created_at,
      s.updated_at,
      s.is_archived,
      COALESCE(SUM(CASE WHEN sess.status = 'completed' THEN sess.duration_seconds ELSE 0 END), 0) AS total_seconds,
      COALESCE(SUM(CASE WHEN sess.status = 'completed' THEN 1 ELSE 0 END), 0) AS session_count
    FROM subjects s
    LEFT JOIN sessions sess ON sess.subject_id = s.id
    WHERE s.id = ?
    GROUP BY s.id
  `);

  const row = stmt.get(id) as RawSubjectRow | undefined;
  return row ? mapSubject(row) : null;
}

export function createSubject(input: CreateSubjectInput): SubjectRecord {
  const db = getDatabase();
  const name = input.name.trim();
  if (!name) {
    throw new Error('Subject name cannot be empty.');
  }

  const duplicate = db
    .prepare(`SELECT id FROM subjects WHERE name = ? COLLATE NOCASE`)
    .get(name) as { id: number } | undefined;

  if (duplicate) {
    throw new Error(`A subject named "${name}" already exists.`);
  }

  const now = new Date().toISOString();
  const description = (input.description ?? '').trim();
  const color = input.color?.trim() || '#3B82F6';
  const icon = input.icon?.trim() || 'BookOpen';

  const result = db
    .prepare(`
      INSERT INTO subjects (name, description, color, icon, created_at, updated_at, is_archived)
      VALUES (?, ?, ?, ?, ?, ?, 0)
    `)
    .run(name, description, color, icon, now, now);

  const created = getSubjectById(Number(result.lastInsertRowid));
  if (!created) {
    throw new Error('Failed to load newly created subject.');
  }
  return created;
}

export function updateSubject(id: number, input: UpdateSubjectInput): SubjectRecord {
  const db = getDatabase();
  const existing = getSubjectById(id);
  if (!existing) {
    throw new Error('Subject not found.');
  }

  const nextName = input.name !== undefined ? input.name.trim() : existing.name;
  if (!nextName) {
    throw new Error('Subject name cannot be empty.');
  }

  if (nextName.toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = db
      .prepare(`SELECT id FROM subjects WHERE name = ? COLLATE NOCASE AND id != ?`)
      .get(nextName, id) as { id: number } | undefined;
    if (duplicate) {
      throw new Error(`A subject named "${nextName}" already exists.`);
    }
  }

  const nextDescription =
    input.description !== undefined ? input.description.trim() : existing.description;
  const nextColor = input.color !== undefined ? input.color.trim() || existing.color : existing.color;
  const nextIcon = input.icon !== undefined ? input.icon.trim() || existing.icon : existing.icon;
  const nextArchived =
    input.is_archived !== undefined ? (input.is_archived ? 1 : 0) : existing.is_archived ? 1 : 0;

  // Prevent archiving a subject with an active session
  if (nextArchived === 1 && !existing.is_archived) {
    const activeForSubject = db
      .prepare(
        `SELECT id FROM sessions WHERE subject_id = ? AND status IN ('running', 'paused') LIMIT 1`
      )
      .get(id) as { id: number } | undefined;
    if (activeForSubject) {
      throw new Error(
        'Cannot archive this subject while it has an active study session. Stop or discard the session first.'
      );
    }
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE subjects
    SET name = ?, description = ?, color = ?, icon = ?, is_archived = ?, updated_at = ?
    WHERE id = ?
  `).run(nextName, nextDescription, nextColor, nextIcon, nextArchived, now, id);

  const updated = getSubjectById(id);
  if (!updated) {
    throw new Error('Failed to load updated subject.');
  }
  return updated;
}

export function deleteSubject(id: number): { deletedSubjectId: number; deletedSessions: number } {
  const db = getDatabase();

  const tx = db.transaction(() => {
    const existing = db.prepare(`SELECT id FROM subjects WHERE id = ?`).get(id) as
      | { id: number }
      | undefined;
    if (!existing) {
      throw new Error('Subject not found.');
    }

    const activeSession = db
      .prepare(
        `SELECT id FROM sessions WHERE subject_id = ? AND status IN ('running', 'paused') LIMIT 1`
      )
      .get(id) as { id: number } | undefined;
    if (activeSession) {
      throw new Error(
        'Cannot delete this subject while it has an active study session. Stop or discard the session first.'
      );
    }

    const sessionCountRow = db
      .prepare(`SELECT COUNT(*) AS count FROM sessions WHERE subject_id = ?`)
      .get(id) as { count: number };

    db.prepare(`DELETE FROM sessions WHERE subject_id = ?`).run(id);
    db.prepare(`DELETE FROM subjects WHERE id = ?`).run(id);

    return {
      deletedSubjectId: id,
      deletedSessions: sessionCountRow.count,
    };
  });

  return tx.immediate();
}
