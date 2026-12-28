export type SessionStatus = 'running' | 'paused' | 'completed' | 'discarded';
export type PauseReason =
  | 'manual'
  | 'lock-screen'
  | 'suspend'
  | 'shutdown'
  | 'crash-recovery';

export interface Session {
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
  paused_at?: string | null;
  pause_reason?: PauseReason | null;
  created_at: string;
  updated_at: string;
  elapsed_seconds: number;
  was_recovered?: boolean;
}

export interface AutoPausedEventPayload {
  reason: 'lock-screen' | 'suspend' | 'shutdown';
  message: string | null;
  session: Session | null;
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
  recentSessions: Session[];
}

export interface AppSettingsInfo {
  appName: string;
  version: string;
  databasePath: string;
  totalSessions: number;
  totalSubjects: number;
  activeSubjects: number;
  fileSizeBytes: number;
}
