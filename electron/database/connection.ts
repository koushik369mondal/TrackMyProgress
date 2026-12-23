import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { runMigrations } from './migrations';

let dbInstance: Database.Database | null = null;
let currentDbPath: string | null = null;

function configurePragmas(db: Database.Database): void {
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.pragma('synchronous = NORMAL');
}

export function initDatabase(dbPath: string): Database.Database {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // Ignore close errors when reinitializing
    }
    dbInstance = null;
  }

  const db = new Database(dbPath);
  configurePragmas(db);
  runMigrations(db);

  dbInstance = db;
  currentDbPath = dbPath;
  return db;
}

export function getDatabase(): Database.Database {
  if (!dbInstance) {
    throw new Error('Database has not been initialized yet.');
  }
  return dbInstance;
}

export function getDatabasePath(): string {
  if (!currentDbPath) {
    throw new Error('Database path has not been initialized yet.');
  }
  return currentDbPath;
}

export function checkpointDatabase(): void {
  if (!dbInstance) return;
  try {
    dbInstance.pragma('wal_checkpoint(TRUNCATE)');
  } catch {
    // Best-effort WAL checkpoint
  }
}

export function closeDatabase(): void {
  if (!dbInstance) return;
  try {
    checkpointDatabase();
    dbInstance.close();
  } finally {
    dbInstance = null;
  }
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  subjectCount?: number;
  sessionCount?: number;
}

export function validateBackupFile(filePath: string): BackupValidationResult {
  if (!fs.existsSync(filePath)) {
    return { valid: false, error: 'Selected backup file does not exist.' };
  }

  const stats = fs.statSync(filePath);
  if (stats.size === 0) {
    return { valid: false, error: 'Selected backup file is empty.' };
  }

  let candidate: Database.Database | null = null;
  try {
    candidate = new Database(filePath, { readonly: true, fileMustExist: true });

    const integrityRow = candidate.pragma('integrity_check', { simple: true });
    if (integrityRow !== 'ok') {
      return { valid: false, error: 'Backup file failed SQLite integrity check.' };
    }

    const tables = candidate
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`)
      .all() as Array<{ name: string }>;
    const tableNames = new Set(tables.map((t) => t.name));

    if (!tableNames.has('subjects') || !tableNames.has('sessions')) {
      return {
        valid: false,
        error: 'Invalid backup format: missing required subjects or sessions tables.',
      };
    }

    const subjectCols = new Set(
      (candidate.prepare(`PRAGMA table_info(subjects)`).all() as Array<{ name: string }>).map(
        (c) => c.name
      )
    );
    const sessionCols = new Set(
      (candidate.prepare(`PRAGMA table_info(sessions)`).all() as Array<{ name: string }>).map(
        (c) => c.name
      )
    );

    const requiredSubjectCols = ['id', 'name'];
    const requiredSessionCols = ['id', 'subject_id', 'start_time', 'duration_seconds', 'status'];

    for (const col of requiredSubjectCols) {
      if (!subjectCols.has(col)) {
        return { valid: false, error: `Invalid backup: subjects table missing column "${col}".` };
      }
    }
    for (const col of requiredSessionCols) {
      if (!sessionCols.has(col)) {
        return { valid: false, error: `Invalid backup: sessions table missing column "${col}".` };
      }
    }

    const subjectCount = (
      candidate.prepare(`SELECT COUNT(*) AS count FROM subjects`).get() as { count: number }
    ).count;
    const sessionCount = (
      candidate.prepare(`SELECT COUNT(*) AS count FROM sessions`).get() as { count: number }
    ).count;

    return { valid: true, subjectCount, sessionCount };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to read SQLite backup file.';
    return { valid: false, error: `Invalid SQLite backup: ${message}` };
  } finally {
    if (candidate) {
      try {
        candidate.close();
      } catch {
        // Ignore
      }
    }
  }
}

export function exportDatabaseToFile(destinationPath: string): Promise<void> {
  const db = getDatabase();
  checkpointDatabase();
  return db.backup(destinationPath).then(() => undefined);
}

function removeWalFiles(dbPath: string): void {
  for (const suffix of ['-wal', '-shm']) {
    const p = `${dbPath}${suffix}`;
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
    }
  }
}

export function replaceDatabaseFromBackup(sourcePath: string): BackupValidationResult {
  const validation = validateBackupFile(sourcePath);
  if (!validation.valid) {
    return validation;
  }

  const activePath = getDatabasePath();
  const safetyBackupPath = `${activePath}.pre-import.bak`;

  // Create a safety copy of the current database before replacing
  if (fs.existsSync(activePath)) {
    checkpointDatabase();
    fs.copyFileSync(activePath, safetyBackupPath);
  }

  closeDatabase();

  try {
    removeWalFiles(activePath);
    fs.copyFileSync(sourcePath, activePath);
    initDatabase(activePath);

    // Clean up safety backup once new database opened and migrated successfully
    if (fs.existsSync(safetyBackupPath)) {
      fs.unlinkSync(safetyBackupPath);
    }

    const db = getDatabase();
    const subjectCount = (
      db.prepare(`SELECT COUNT(*) AS count FROM subjects`).get() as { count: number }
    ).count;
    const sessionCount = (
      db.prepare(`SELECT COUNT(*) AS count FROM sessions`).get() as { count: number }
    ).count;

    return { valid: true, subjectCount, sessionCount };
  } catch (err) {
    // Attempt automatic rollback to safety backup
    try {
      closeDatabase();
      removeWalFiles(activePath);
      if (fs.existsSync(safetyBackupPath)) {
        fs.copyFileSync(safetyBackupPath, activePath);
        fs.unlinkSync(safetyBackupPath);
      }
      initDatabase(activePath);
    } catch {
      // Nothing else to do
    }

    const message = err instanceof Error ? err.message : 'Failed to import database backup.';
    return { valid: false, error: message };
  }
}
