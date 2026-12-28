import type {
  AppSettingsInfo,
  AutoPausedEventPayload,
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
import type {
  ActivityCategory,
  ActivityDashboardData,
  ActivityMonitorStatus,
  ActivitySession,
  ActivitySettings,
  TrackedApplication,
  TrackedWebsite,
} from './activity';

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
    onAutoPaused: (callback: (payload: AutoPausedEventPayload) => void) => () => void;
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
  activity: {
    getStatus: () => Promise<IpcResult<ActivityMonitorStatus>>;
    getDashboard: (date?: string) => Promise<IpcResult<ActivityDashboardData>>;
    getSettings: () => Promise<IpcResult<ActivitySettings>>;
    updateSettings: (payload: Partial<ActivitySettings>) => Promise<IpcResult<ActivitySettings>>;
    setEnabled: (enabled: boolean) => Promise<IpcResult<ActivityMonitorStatus>>;
    pause: () => Promise<IpcResult<ActivityMonitorStatus>>;
    resume: () => Promise<IpcResult<ActivityMonitorStatus>>;
    requestPermission: () => Promise<IpcResult<boolean>>;
    getApplications: () => Promise<IpcResult<TrackedApplication[]>>;
    getWebsites: () => Promise<IpcResult<TrackedWebsite[]>>;
    updateApplicationRule: (
      id: number,
      payload: { category?: ActivityCategory; isExcluded?: boolean }
    ) => Promise<IpcResult<TrackedApplication>>;
    updateWebsiteRule: (
      id: number,
      payload: { category?: ActivityCategory; isExcluded?: boolean }
    ) => Promise<IpcResult<TrackedWebsite>>;
    addWebsiteRule: (payload: {
      domain: string;
      category: ActivityCategory;
      isExcluded?: boolean;
    }) => Promise<IpcResult<TrackedWebsite>>;
    reclassifySession: (
      id: number,
      payload: { category: ActivityCategory; applyAsRule?: boolean }
    ) => Promise<IpcResult<ActivitySession>>;
    clearHistory: () => Promise<IpcResult<{ deletedSessions: number; deletedEvents: number }>>;
    onStatusChange: (callback: (status: ActivityMonitorStatus) => void) => () => void;
  };
}

declare global {
  interface Window {
    trackMyProgress: TrackMyProgressAPI;
  }
}

export {};
