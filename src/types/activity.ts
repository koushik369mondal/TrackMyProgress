export type ActivityCategory = 'productive' | 'distracting' | 'neutral' | 'unknown';
export type RuleSource = 'user' | 'default' | 'auto';
export type HelperPermissionStatus = 'granted' | 'missing' | 'not_required' | 'unknown';
export type UrlDetectionCapability =
  | 'live_uia'
  | 'live_ax'
  | 'fallback_title'
  | 'private_excluded'
  | 'permission_missing'
  | 'unavailable'
  | 'standby';

export interface ActivityMonitorStatus {
  platform: string;
  helperAvailable: boolean;
  helperPath: string | null;
  helperRunning: boolean;
  trackingEnabled: boolean;
  paused: boolean;
  isIdle: boolean;
  isSleeping: boolean;
  permissionStatus: HelperPermissionStatus;
  appMonitoringStatus: 'active' | 'paused' | 'stopped' | 'unavailable';
  browserMonitoringStatus: 'active' | 'standby' | 'permission_missing' | 'unavailable';
  urlDetectionStatus: UrlDetectionCapability;
  currentApp: string | null;
  currentProcess: string | null;
  currentDomain: string | null;
  currentWindowTitle: string | null;
  currentCategory: ActivityCategory | null;
  lastUpdatedAt: string | null;
  lastError: string | null;
}

export interface ActivitySettings {
  trackingEnabled: boolean;
  idleThresholdSeconds: number;
  excludePrivateBrowsing: boolean;
  storeDomainsOnly: boolean;
  storeWindowTitles: boolean;
  pollIntervalMs: number;
}

export interface TrackedApplication {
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

export interface TrackedWebsite {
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

export interface ActivitySession {
  id: number;
  application_id: number | null;
  website_id: number | null;
  app_name: string;
  process_name: string;
  window_title: string;
  domain: string | null;
  category: ActivityCategory;
  classification_source: string;
  detection_method: 'uia_url' | 'ax_url' | 'window_title' | 'app_only';
  is_browser: boolean;
  is_private: boolean;
  start_time: string;
  end_time: string;
  duration_seconds: number;
  created_at: string;
}

export interface ActivityEvent {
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
  recentSessions: ActivitySession[];
  recentEvents: ActivityEvent[];
}
