# TrackMyProgress

> **Track Your Time. Measure Your Progress.**

An offline-first Windows desktop study progress tracker built with **Electron**, **React**, **TypeScript**, **Tailwind CSS**, **Recharts**, and **SQLite (`better-sqlite3`)**.

All study data is stored locally on your machine—no cloud database, no accounts, no subscriptions, no internet connection required.

---

## Features

- **Per-Subject Study Stopwatch** — Precision timestamp-based timer (`HH:MM:SS`) with Start, Pause, Resume, and Stop. Enforces a single global active session, never counts paused time, survives React UI refreshes, and recovers unfinished sessions after unexpected shutdowns or restarts.
- **Session Notes** — Automatically prompts *"What did you learn today?"* when stopping a session. Save, discard, or cancel (returning to the active session without losing elapsed time). Notes remain editable anytime from Session History.
- **Dashboard Analytics** — Live SQLite-driven KPI cards (Total Study Time, Today's Study Time, Completed Sessions, Active Subjects), Weekly Study Activity bar chart (Mon–Sun in local timezone), Subject Distribution donut chart, Subject Overview cards, and Recent Sessions list.
- **Subject Management** — Full CRUD for subjects with name, category/description, color accent, icon picker, archive/restore (preserving historical sessions), duplicate prevention, and safe deletion confirmation.
- **Session History** — Searchable, filterable (by subject and local date range), sortable (newest/oldest) table with summary metrics (total sessions, total hours, average duration), detailed session modal, inline notes editing, and safe deletion.
- **Local Backups & Export** — View database location and size, export/import validated `.sqlite` backups with integrity checks and confirmation before overwriting, export study sessions as UTF-8 `.csv`, and reset application data with explicit confirmation.
- **Default Subjects** — Automatically seeded on first launch:
  1. **DSA** — Placement Preparation (Blue)
  2. **Django** — Development (Green)
  3. **GATE 2027** — Competitive Examination (Purple)
  4. **Engineering Mathematics** — University Examination (Orange)

---

## Security & Architecture

- `contextIsolation: true`
- `nodeIntegration: false`
- `sandbox: true`
- Strict Content Security Policy (`default-src 'self'`)
- Explicit `contextBridge` API (`window.trackMyProgress`) with validated IPC inputs
- No Node.js or SQLite code in the React renderer process

---

## Commands

```bash
# Install dependencies (automatically rebuilds better-sqlite3 for Electron)
npm install

# Run in development mode (Vite + Electron)
npm run dev

# Run TypeScript checks
npm run typecheck

# Compile app and preview production bundle without packaging
npm run preview

# Build Windows x64 NSIS installer -> release/TrackMyProgress Setup.exe
npm run build
```

---

## Database Location

TrackMyProgress stores all subjects, sessions, notes, and timestamps locally inside the OS user data directory:

```
%APPDATA%\trackmyprogress\trackmyprogress.sqlite
```

Database files are never stored inside temporary or build directories, so your data survives app updates and reinstalls.

---

## Project Structure

```text
TrackMyProgress/
├── electron/
│   ├── main.ts                 # Electron main process, window, heartbeat & lifecycle
│   ├── preload.ts              # Sandboxed contextBridge IPC API
│   ├── database/
│   │   ├── connection.ts       # SQLite connection, WAL mode, backup validation/import
│   │   ├── schema.ts           # Schema DDL & default subjects seed
│   │   ├── migrations.ts       # Versioned idempotent migrations
│   │   ├── subjects.ts         # Subject CRUD repository
│   │   └── sessions.ts         # Timer state engine, recovery, history & analytics
│   └── ipc/
│       ├── validation.ts       # Strict IPC input validators
│       ├── subjectHandlers.ts  # Subject IPC handlers
│       ├── sessionHandlers.ts  # Session & timer IPC handlers
│       └── dashboardHandlers.ts# Dashboard, settings, CSV & backup IPC handlers
├── src/
│   ├── components/             # Layout, Dashboard, Subjects, Timer, Sessions, Common
│   ├── pages/                  # Dashboard, Subjects, Timer, History, Settings
│   ├── hooks/                  # useTimer, useSubjects, useSessions
│   ├── types/                  # TypeScript interfaces & Electron API declarations
│   ├── utils/                  # Duration formatting, local date & summary utilities
│   ├── styles/index.css        # Tailwind CSS v4 theme & scrollbar styles
│   ├── App.tsx                 # App shell, global timer state, recovery & notes modals
│   └── main.tsx                # React entrypoint
├── build/                      # Windows app icons (icon.ico, icon.png)
├── electron-builder.yml        # NSIS Windows x64 installer config
├── vite.config.ts              # Vite + React + Tailwind config
├── tsconfig.json               # Renderer TypeScript config
└── tsconfig.electron.json      # Electron main/preload TypeScript config
```
