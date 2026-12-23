import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import fs from 'fs';
import path from 'path';
import {
  exportDatabaseToFile,
  getDatabase,
  getDatabasePath,
  replaceDatabaseFromBackup,
  validateBackupFile,
} from '../database/connection';
import {
  getAllSessionsForCsv,
  getDashboardStatistics,
  resetAllData,
} from '../database/sessions';
import { fail, ok } from './validation';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatDurationCsv(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export function registerDashboardHandlers(getMainWindow: () => BrowserWindow | null): void {
  ipcMain.handle('dashboard:getStatistics', () => {
    try {
      return ok(getDashboardStatistics());
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('settings:getInfo', () => {
    try {
      const db = getDatabase();
      const dbPath = getDatabasePath();
      const totalSessions = (
        db.prepare(`SELECT COUNT(*) AS count FROM sessions WHERE status = 'completed'`).get() as {
          count: number;
        }
      ).count;
      const totalSubjects = (
        db.prepare(`SELECT COUNT(*) AS count FROM subjects`).get() as { count: number }
      ).count;
      const activeSubjects = (
        db.prepare(`SELECT COUNT(*) AS count FROM subjects WHERE is_archived = 0`).get() as {
          count: number;
        }
      ).count;
      const fileSizeBytes = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0;

      return ok({
        appName: 'TrackMyProgress',
        version: app.getVersion(),
        databasePath: dbPath,
        totalSessions,
        totalSubjects,
        activeSubjects,
        fileSizeBytes,
      });
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('settings:resetData', () => {
    try {
      return ok(resetAllData());
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('app:openDatabaseFolder', async () => {
    try {
      const dbPath = getDatabasePath();
      if (fs.existsSync(dbPath)) {
        shell.showItemInFolder(dbPath);
      } else {
        await shell.openPath(path.dirname(dbPath));
      }
      return ok(true);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('backup:export', async () => {
    try {
      const win = getMainWindow();
      const dateStamp = new Date().toISOString().slice(0, 10);
      const options: Electron.SaveDialogOptions = {
        title: 'Export TrackMyProgress Database Backup',
        defaultPath: path.join(
          app.getPath('documents'),
          `trackmyprogress-backup-${dateStamp}.sqlite`
        ),
        filters: [
          { name: 'SQLite Database', extensions: ['sqlite', 'db'] },
          { name: 'All Files', extensions: ['*'] },
        ],
      };

      const result = win
        ? await dialog.showSaveDialog(win, options)
        : await dialog.showSaveDialog(options);

      if (result.canceled || !result.filePath) {
        return ok({ canceled: true as const });
      }

      await exportDatabaseToFile(result.filePath);
      return ok({ canceled: false as const, filePath: result.filePath });
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('backup:import', async () => {
    try {
      const win = getMainWindow();
      const options: Electron.OpenDialogOptions = {
        title: 'Select TrackMyProgress Backup File',
        properties: ['openFile'],
        filters: [
          { name: 'SQLite Database', extensions: ['sqlite', 'db'] },
          { name: 'All Files', extensions: ['*'] },
        ],
      };

      const result = win
        ? await dialog.showOpenDialog(win, options)
        : await dialog.showOpenDialog(options);

      if (result.canceled || result.filePaths.length === 0) {
        return ok({ canceled: true as const });
      }

      const selectedPath = result.filePaths[0];
      const validation = validateBackupFile(selectedPath);
      if (!validation.valid) {
        return fail(new Error(validation.error ?? 'Selected file is not a valid backup.'));
      }

      // Ask native confirmation before overwriting active database
      const confirmOpts: Electron.MessageBoxOptions = {
        type: 'warning',
        title: 'Confirm Database Import',
        message: 'Replace your current local database with this backup?',
        detail: `The selected backup passed integrity verification and contains ${validation.subjectCount} subject(s) and ${validation.sessionCount} session(s).\n\nYour current data will be replaced. Consider exporting a backup first if needed.`,
        buttons: ['Replace Database', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        noLink: true,
      };

      const confirmation = win
        ? await dialog.showMessageBox(win, confirmOpts)
        : await dialog.showMessageBox(confirmOpts);

      if (confirmation.response !== 0) {
        return ok({ canceled: true as const });
      }

      const replaceResult = replaceDatabaseFromBackup(selectedPath);
      if (!replaceResult.valid) {
        return fail(new Error(replaceResult.error ?? 'Failed to import database backup.'));
      }

      return ok({
        canceled: false as const,
        filePath: selectedPath,
        subjectCount: replaceResult.subjectCount ?? 0,
        sessionCount: replaceResult.sessionCount ?? 0,
      });
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('backup:exportCsv', async () => {
    try {
      const win = getMainWindow();
      const dateStamp = new Date().toISOString().slice(0, 10);
      const options: Electron.SaveDialogOptions = {
        title: 'Export Study Sessions as CSV',
        defaultPath: path.join(
          app.getPath('documents'),
          `trackmyprogress-sessions-${dateStamp}.csv`
        ),
        filters: [{ name: 'CSV Spreadsheet', extensions: ['csv'] }],
      };

      const result = win
        ? await dialog.showSaveDialog(win, options)
        : await dialog.showSaveDialog(options);

      if (result.canceled || !result.filePath) {
        return ok({ canceled: true as const });
      }

      const sessions = getAllSessionsForCsv();
      const headers = [
        'Session ID',
        'Subject',
        'Topic',
        'Notes',
        'Date (Local)',
        'Start Time (Local)',
        'End Time (Local)',
        'Duration (HH:MM:SS)',
        'Duration (Seconds)',
        'Status',
      ];

      const lines = [headers.map(escapeCsvCell).join(',')];
      for (const s of sessions) {
        const start = new Date(s.start_time);
        const end = s.end_time ? new Date(s.end_time) : null;
        lines.push(
          [
            s.id,
            s.subject_name,
            s.topic,
            s.notes,
            start.toLocaleDateString(),
            start.toLocaleTimeString(),
            end ? end.toLocaleTimeString() : '',
            formatDurationCsv(s.duration_seconds),
            s.duration_seconds,
            s.status,
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }

      // UTF-8 BOM for clean Excel compatibility on Windows
      fs.writeFileSync(result.filePath, `\uFEFF${lines.join('\r\n')}`, 'utf-8');
      return ok({
        canceled: false as const,
        filePath: result.filePath,
        rowCount: sessions.length,
      });
    } catch (err) {
      return fail(err);
    }
  });
}
