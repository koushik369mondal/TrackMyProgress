export interface DefaultSubjectSeed {
  name: string;
  description: string;
  color: string;
  icon: string;
}

export const DEFAULT_SUBJECTS: DefaultSubjectSeed[] = [
  {
    name: 'DSA',
    description: 'Placement Preparation',
    color: '#3B82F6',
    icon: 'Code2',
  },
  {
    name: 'Django',
    description: 'Development',
    color: '#10B981',
    icon: 'Server',
  },
  {
    name: 'GATE 2027',
    description: 'Competitive Examination',
    color: '#8B5CF6',
    icon: 'GraduationCap',
  },
  {
    name: 'Engineering Mathematics',
    description: 'University Examination',
    color: '#F59E0B',
    icon: 'Sigma',
  },
];

export const INITIAL_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '#3B82F6',
    icon TEXT NOT NULL DEFAULT 'BookOpen',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    is_archived INTEGER NOT NULL DEFAULT 0
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_subjects_name_unique
    ON subjects(name COLLATE NOCASE);

  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject_id INTEGER NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    accumulated_ms INTEGER NOT NULL DEFAULT 0,
    topic TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'completed' CHECK(status IN ('running', 'paused', 'completed', 'discarded')),
    last_resumed_at TEXT,
    last_heartbeat_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_subject_id
    ON sessions(subject_id);

  CREATE INDEX IF NOT EXISTS idx_sessions_start_time
    ON sessions(start_time);

  CREATE INDEX IF NOT EXISTS idx_sessions_status
    ON sessions(status);

  CREATE UNIQUE INDEX IF NOT EXISTS idx_single_active_session
    ON sessions((1))
    WHERE status IN ('running', 'paused');
`;
