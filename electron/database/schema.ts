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

export type ActivityCategory = 'productive' | 'distracting' | 'neutral' | 'unknown';

export interface DefaultAppRuleSeed {
  process_name: string;
  display_name: string;
  category: ActivityCategory;
}

export interface DefaultWebsiteRuleSeed {
  domain: string;
  display_name: string;
  category: ActivityCategory;
}

export const DEFAULT_ACTIVITY_APP_RULES: DefaultAppRuleSeed[] = [
  { process_name: 'code.exe', display_name: 'VS Code', category: 'productive' },
  { process_name: 'com.microsoft.vscode', display_name: 'VS Code', category: 'productive' },
  { process_name: 'cursor.exe', display_name: 'Cursor', category: 'productive' },
  { process_name: 'pycharm64.exe', display_name: 'PyCharm', category: 'productive' },
  { process_name: 'idea64.exe', display_name: 'IntelliJ IDEA', category: 'productive' },
  { process_name: 'webstorm64.exe', display_name: 'WebStorm', category: 'productive' },
  { process_name: 'windowsterminal.exe', display_name: 'Windows Terminal', category: 'productive' },
  { process_name: 'com.apple.terminal', display_name: 'Terminal', category: 'productive' },
  { process_name: 'com.googlecode.iterm2', display_name: 'iTerm2', category: 'productive' },
  { process_name: 'powershell.exe', display_name: 'PowerShell', category: 'productive' },
  { process_name: 'pwsh.exe', display_name: 'PowerShell', category: 'productive' },
  { process_name: 'cmd.exe', display_name: 'Command Prompt', category: 'productive' },
  { process_name: 'obsidian.exe', display_name: 'Obsidian', category: 'productive' },
  { process_name: 'notion.exe', display_name: 'Notion', category: 'productive' },
  { process_name: 'postman.exe', display_name: 'Postman', category: 'productive' },
  { process_name: 'acrobat.exe', display_name: 'Adobe Acrobat', category: 'productive' },
  { process_name: 'trackmyprogress.exe', display_name: 'TrackMyProgress', category: 'productive' },
  { process_name: 'com.trackmyprogress.desktop', display_name: 'TrackMyProgress', category: 'productive' },
  { process_name: 'chrome.exe', display_name: 'Google Chrome', category: 'neutral' },
  { process_name: 'com.google.chrome', display_name: 'Google Chrome', category: 'neutral' },
  { process_name: 'brave.exe', display_name: 'Brave Browser', category: 'neutral' },
  { process_name: 'com.brave.browser', display_name: 'Brave Browser', category: 'neutral' },
  { process_name: 'msedge.exe', display_name: 'Microsoft Edge', category: 'neutral' },
  { process_name: 'firefox.exe', display_name: 'Firefox', category: 'neutral' },
  { process_name: 'explorer.exe', display_name: 'File Explorer', category: 'neutral' },
  { process_name: 'com.apple.finder', display_name: 'Finder', category: 'neutral' },
  { process_name: 'discord.exe', display_name: 'Discord', category: 'distracting' },
  { process_name: 'spotify.exe', display_name: 'Spotify', category: 'neutral' },
  { process_name: 'steam.exe', display_name: 'Steam', category: 'distracting' },
];

export const DEFAULT_ACTIVITY_WEBSITE_RULES: DefaultWebsiteRuleSeed[] = [
  { domain: 'github.com', display_name: 'GitHub', category: 'productive' },
  { domain: 'stackoverflow.com', display_name: 'Stack Overflow', category: 'productive' },
  { domain: 'leetcode.com', display_name: 'LeetCode', category: 'productive' },
  { domain: 'geeksforgeeks.org', display_name: 'GeeksforGeeks', category: 'productive' },
  { domain: 'codeforces.com', display_name: 'Codeforces', category: 'productive' },
  { domain: 'codechef.com', display_name: 'CodeChef', category: 'productive' },
  { domain: 'developer.mozilla.org', display_name: 'MDN Web Docs', category: 'productive' },
  { domain: 'docs.djangoproject.com', display_name: 'Django Docs', category: 'productive' },
  { domain: 'docs.python.org', display_name: 'Python Docs', category: 'productive' },
  { domain: 'react.dev', display_name: 'React Docs', category: 'productive' },
  { domain: 'typescriptlang.org', display_name: 'TypeScript Docs', category: 'productive' },
  { domain: 'coursera.org', display_name: 'Coursera', category: 'productive' },
  { domain: 'nptel.ac.in', display_name: 'NPTEL', category: 'productive' },
  { domain: 'gateoverflow.in', display_name: 'GATE Overflow', category: 'productive' },
  { domain: 'localhost', display_name: 'Localhost Dev', category: 'productive' },
  { domain: '127.0.0.1', display_name: 'Localhost Dev', category: 'productive' },
  { domain: 'youtube.com', display_name: 'YouTube', category: 'distracting' },
  { domain: 'reddit.com', display_name: 'Reddit', category: 'distracting' },
  { domain: 'instagram.com', display_name: 'Instagram', category: 'distracting' },
  { domain: 'facebook.com', display_name: 'Facebook', category: 'distracting' },
  { domain: 'x.com', display_name: 'X (Twitter)', category: 'distracting' },
  { domain: 'twitter.com', display_name: 'Twitter', category: 'distracting' },
  { domain: 'netflix.com', display_name: 'Netflix', category: 'distracting' },
  { domain: 'twitch.tv', display_name: 'Twitch', category: 'distracting' },
  { domain: 'tiktok.com', display_name: 'TikTok', category: 'distracting' },
];

export const DEFAULT_ACTIVITY_SETTINGS: Record<string, string> = {
  tracking_enabled: 'false',
  idle_threshold_seconds: '180',
  exclude_private_browsing: 'true',
  store_domains_only: 'true',
  store_window_titles: 'true',
  poll_interval_ms: '1500',
};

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

export const ACTIVITY_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS tracked_applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    process_name TEXT NOT NULL,
    display_name TEXT NOT NULL,
    executable_path TEXT NOT NULL DEFAULT '',
    bundle_id TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'unknown' CHECK(category IN ('productive', 'distracting', 'neutral', 'unknown')),
    rule_source TEXT NOT NULL DEFAULT 'auto' CHECK(rule_source IN ('user', 'default', 'auto')),
    is_excluded INTEGER NOT NULL DEFAULT 0,
    total_seconds INTEGER NOT NULL DEFAULT 0,
    last_seen_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_tracked_apps_process_unique
    ON tracked_applications(process_name COLLATE NOCASE);

  CREATE TABLE IF NOT EXISTS tracked_websites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    domain TEXT NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'unknown' CHECK(category IN ('productive', 'distracting', 'neutral', 'unknown')),
    rule_source TEXT NOT NULL DEFAULT 'auto' CHECK(rule_source IN ('user', 'default', 'auto')),
    is_excluded INTEGER NOT NULL DEFAULT 0,
    total_seconds INTEGER NOT NULL DEFAULT 0,
    last_seen_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_tracked_websites_domain_unique
    ON tracked_websites(domain COLLATE NOCASE);

  CREATE TABLE IF NOT EXISTS activity_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    application_id INTEGER,
    website_id INTEGER,
    app_name TEXT NOT NULL,
    process_name TEXT NOT NULL,
    window_title TEXT NOT NULL DEFAULT '',
    domain TEXT,
    category TEXT NOT NULL DEFAULT 'unknown' CHECK(category IN ('productive', 'distracting', 'neutral', 'unknown')),
    classification_source TEXT NOT NULL DEFAULT 'unknown',
    detection_method TEXT NOT NULL DEFAULT 'window_title',
    is_browser INTEGER NOT NULL DEFAULT 0,
    is_private INTEGER NOT NULL DEFAULT 0,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (application_id) REFERENCES tracked_applications(id) ON DELETE SET NULL,
    FOREIGN KEY (website_id) REFERENCES tracked_websites(id) ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS idx_activity_sessions_start_time
    ON activity_sessions(start_time);

  CREATE INDEX IF NOT EXISTS idx_activity_sessions_app_id
    ON activity_sessions(application_id);

  CREATE INDEX IF NOT EXISTS idx_activity_sessions_website_id
    ON activity_sessions(website_id);

  CREATE INDEX IF NOT EXISTS idx_activity_sessions_category
    ON activity_sessions(category);

  CREATE TABLE IF NOT EXISTS activity_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    app_name TEXT,
    process_name TEXT,
    domain TEXT,
    window_title TEXT,
    details TEXT NOT NULL DEFAULT '',
    occurred_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_activity_events_occurred_at
    ON activity_events(occurred_at);

  CREATE TABLE IF NOT EXISTS activity_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`;
