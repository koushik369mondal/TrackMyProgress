import type Database from 'better-sqlite3';
import {
  ACTIVITY_SCHEMA_SQL,
  DEFAULT_ACTIVITY_APP_RULES,
  DEFAULT_ACTIVITY_SETTINGS,
  DEFAULT_ACTIVITY_WEBSITE_RULES,
  DEFAULT_SUBJECTS,
  INITIAL_SCHEMA_SQL,
} from './schema';

interface Migration {
  version: number;
  name: string;
  up: (db: Database.Database) => void;
}

function getColumnNames(db: Database.Database, table: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return new Set(rows.map((r) => r.name));
}

function seedActivityDefaults(db: Database.Database): void {
  const now = new Date().toISOString();

  const insertSetting = db.prepare(`
    INSERT OR IGNORE INTO activity_settings (key, value, updated_at)
    VALUES (?, ?, ?)
  `);
  for (const [key, value] of Object.entries(DEFAULT_ACTIVITY_SETTINGS)) {
    insertSetting.run(key, value, now);
  }

  const insertAppRule = db.prepare(`
    INSERT OR IGNORE INTO tracked_applications (
      process_name, display_name, executable_path, bundle_id, category,
      rule_source, is_excluded, total_seconds, last_seen_at, created_at, updated_at
    )
    VALUES (?, ?, '', '', ?, 'default', 0, 0, NULL, ?, ?)
  `);
  for (const rule of DEFAULT_ACTIVITY_APP_RULES) {
    insertAppRule.run(rule.process_name, rule.display_name, rule.category, now, now);
  }

  const insertWebRule = db.prepare(`
    INSERT OR IGNORE INTO tracked_websites (
      domain, display_name, category, rule_source, is_excluded,
      total_seconds, last_seen_at, created_at, updated_at
    )
    VALUES (?, ?, ?, 'default', 0, 0, NULL, ?, ?)
  `);
  for (const rule of DEFAULT_ACTIVITY_WEBSITE_RULES) {
    insertWebRule.run(rule.domain, rule.display_name, rule.category, now, now);
  }
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    up: (db) => {
      db.exec(INITIAL_SCHEMA_SQL);
    },
  },
  {
    version: 2,
    name: 'ensure_timer_and_topic_columns',
    up: (db) => {
      const subjectCols = getColumnNames(db, 'subjects');
      if (!subjectCols.has('description')) {
        db.exec(`ALTER TABLE subjects ADD COLUMN description TEXT NOT NULL DEFAULT ''`);
      }
      if (!subjectCols.has('color')) {
        db.exec(`ALTER TABLE subjects ADD COLUMN color TEXT NOT NULL DEFAULT '#3B82F6'`);
      }
      if (!subjectCols.has('icon')) {
        db.exec(`ALTER TABLE subjects ADD COLUMN icon TEXT NOT NULL DEFAULT 'BookOpen'`);
      }
      if (!subjectCols.has('updated_at')) {
        db.exec(`ALTER TABLE subjects ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''`);
        db.exec(`UPDATE subjects SET updated_at = COALESCE(created_at, datetime('now')) WHERE updated_at = ''`);
      }
      if (!subjectCols.has('is_archived')) {
        db.exec(`ALTER TABLE subjects ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0`);
      }

      const sessionCols = getColumnNames(db, 'sessions');
      if (!sessionCols.has('accumulated_ms')) {
        db.exec(`ALTER TABLE sessions ADD COLUMN accumulated_ms INTEGER NOT NULL DEFAULT 0`);
        db.exec(`UPDATE sessions SET accumulated_ms = COALESCE(duration_seconds, 0) * 1000`);
      }
      if (!sessionCols.has('topic')) {
        db.exec(`ALTER TABLE sessions ADD COLUMN topic TEXT NOT NULL DEFAULT ''`);
      }
      if (!sessionCols.has('last_resumed_at')) {
        db.exec(`ALTER TABLE sessions ADD COLUMN last_resumed_at TEXT`);
      }
      if (!sessionCols.has('last_heartbeat_at')) {
        db.exec(`ALTER TABLE sessions ADD COLUMN last_heartbeat_at TEXT`);
      }
      if (!sessionCols.has('updated_at')) {
        db.exec(`ALTER TABLE sessions ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''`);
        db.exec(`UPDATE sessions SET updated_at = COALESCE(created_at, datetime('now')) WHERE updated_at = ''`);
      }

      db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_subjects_name_unique
          ON subjects(name COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_sessions_subject_id
          ON sessions(subject_id);
        CREATE INDEX IF NOT EXISTS idx_sessions_start_time
          ON sessions(start_time);
        CREATE INDEX IF NOT EXISTS idx_sessions_status
          ON sessions(status);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_single_active_session
          ON sessions((1))
          WHERE status IN ('running', 'paused');
      `);
    },
  },
  {
    version: 3,
    name: 'activity_monitoring_tables',
    up: (db) => {
      db.exec(ACTIVITY_SCHEMA_SQL);
      seedActivityDefaults(db);
    },
  },
  {
    version: 4,
    name: 'session_pause_metadata',
    up: (db) => {
      const sessionCols = getColumnNames(db, 'sessions');
      if (!sessionCols.has('paused_at')) {
        db.exec(`ALTER TABLE sessions ADD COLUMN paused_at TEXT`);
      }
      if (!sessionCols.has('pause_reason')) {
        db.exec(`ALTER TABLE sessions ADD COLUMN pause_reason TEXT`);
      }
    },
  },
];

export function seedDefaultSubjects(db: Database.Database): void {
  const metaRow = db
    .prepare(`SELECT value FROM app_meta WHERE key = 'default_subjects_seeded'`)
    .get() as { value: string } | undefined;

  if (metaRow?.value === '1') {
    return;
  }

  const countRow = db.prepare(`SELECT COUNT(*) AS count FROM subjects`).get() as { count: number };
  const now = new Date().toISOString();

  const insertSubject = db.prepare(`
    INSERT OR IGNORE INTO subjects (name, description, color, icon, created_at, updated_at, is_archived)
    VALUES (@name, @description, @color, @icon, @created_at, @updated_at, 0)
  `);

  const setMeta = db.prepare(`
    INSERT INTO app_meta (key, value) VALUES ('default_subjects_seeded', '1')
    ON CONFLICT(key) DO UPDATE SET value = '1'
  `);

  const tx = db.transaction(() => {
    if (countRow.count === 0) {
      for (const subject of DEFAULT_SUBJECTS) {
        insertSubject.run({
          ...subject,
          created_at: now,
          updated_at: now,
        });
      }
    }
    setMeta.run();
  });

  tx();
}

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const getApplied = db.prepare(`SELECT version FROM schema_migrations`);
  const appliedVersions = new Set(
    (getApplied.all() as Array<{ version: number }>).map((row) => row.version)
  );

  const recordMigration = db.prepare(`
    INSERT INTO schema_migrations (version, name, applied_at)
    VALUES (?, ?, ?)
  `);

  for (const migration of MIGRATIONS) {
    if (appliedVersions.has(migration.version)) {
      continue;
    }

    const applyTx = db.transaction(() => {
      migration.up(db);
      recordMigration.run(migration.version, migration.name, new Date().toISOString());
    });

    applyTx();
  }

  seedDefaultSubjects(db);
}
