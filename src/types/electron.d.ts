import type {
  AppSettingsInfo,
  DashboardStatistics,
  Session,
  SessionFilters,
} from './session';
import type {
  CreateSubjectPayload,
  Subject,
  UpdateSubjectPayload,
} from './subject';
import type { InstallUpdateResult, UpdateState } from './update';

export type IpcResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export type ExportBackupResult =
  | { canceled: true }
  | { canceled: false; filePath: string };

export type ImportBackupResult =
  | { canceled: true }
  | { canceled: false; filePath: string; subjectCount: number; sessionCount: number };

export type ExportCsvResult =
  | { canceled: true }
  | { canceled: false; filePath: string; rowCount: number };

export interface TrackMyProgressAPI {
  subjects: {
    getAll: (includeArchived?: boolean) => Promise<IpcResult<Subject[]>>;
    create: (data: CreateSubjectPayload) => Promise<IpcResult<Subject>>;
    update: (id: number, data: UpdateSubjectPayload) => Promise<IpcResult<Subject>>;
    delete: (id: number) => Promise<IpcResult<{ deletedSubjectId: number; deletedSessions: number }>>;
  };
  sessions: {
    getAll: (filters?: SessionFilters) => Promise<IpcResult<Session[]>>;
    getById: (id: number) => Promise<IpcResult<Session>>;
    getActive: () => Promise<IpcResult<Session | null>>;
    start: (subjectId: number) => Promise<IpcResult<Session>>;
    pause: (sessionId: number) => Promise<IpcResult<Session>>;
    resume: (sessionId: number) => Promise<IpcResult<Session>>;
    stop: (
      sessionId: number,
      notesOrPayload: string | { notes: string; topic?: string },
      topic?: string
    ) => Promise<IpcResult<Session>>;
    discard: (sessionId: number) => Promise<IpcResult<{ discardedId: number }>>;
    updateNotes: (
      id: number,
      notesOrPayload: string | { notes: string; topic?: string },
      topic?: string
    ) => Promise<IpcResult<Session>>;
    delete: (id: number) => Promise<IpcResult<{ deletedId: number }>>;
  };
  dashboard: {
    getStatistics: () => Promise<IpcResult<DashboardStatistics>>;
  };
  settings: {
    getInfo: () => Promise<IpcResult<AppSettingsInfo>>;
    resetData: () => Promise<IpcResult<{ subjectCount: number; sessionCount: number }>>;
  };
  backup: {
    export: () => Promise<IpcResult<ExportBackupResult>>;
    import: () => Promise<IpcResult<ImportBackupResult>>;
    exportCsv: () => Promise<IpcResult<ExportCsvResult>>;
  };
  app: {
    openDatabaseFolder: () => Promise<IpcResult<boolean>>;
  };
  updates: {
    getState: () => Promise<IpcResult<UpdateState>>;
    check: () => Promise<IpcResult<UpdateState>>;
    download: () => Promise<IpcResult<UpdateState>>;
    installAndRestart: (options?: {
      confirmActiveSession?: boolean;
    }) => Promise<IpcResult<InstallUpdateResult>>;
    onStateChange: (callback: (state: UpdateState) => void) => () => void;
  };
}

declare global {
  interface Window {
    trackMyProgress: TrackMyProgressAPI;
  }
}

export {};
