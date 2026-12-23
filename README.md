<div align="center">

# TrackMyProgress

### **Track Your Time. Measure Your Progress.**

An offline-first Windows desktop study progress tracker designed to help you manage subjects, track focused study sessions, record learning notes, and visualize your progress — completely free and 100% local.

[![Platform](https://img.shields.io/badge/Platform-Windows%20x64-0078D6?style=flat-square&logo=windows&logoColor=white)](#download--installation)
[![Offline First](https://img.shields.io/badge/Mode-100%25%20Offline-10B981?style=flat-square)](#data-storage--privacy)
[![Database](https://img.shields.io/badge/Database-SQLite%20(Local)-003B57?style=flat-square&logo=sqlite&logoColor=white)](#data-storage--privacy)
[![Electron](https://img.shields.io/badge/Electron-Desktop-47848F?style=flat-square&logo=electron&logoColor=white)](#technology-stack)
[![React](https://img.shields.io/badge/React-TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](#technology-stack)
[![Status](https://img.shields.io/badge/Status-Active%20Development-8B5CF6?style=flat-square)](#contributing)

[Download for Windows](https://github.com/YOUR_USERNAME/TrackMyProgress/releases/latest) · [How to Use](#how-to-use) · [Developer Setup](#developer-setup) · [Report an Issue](https://github.com/YOUR_USERNAME/TrackMyProgress/issues)

</div>

---

## Table of Contents

- [About](#about)
- [Screenshots](#screenshots)
- [Features](#features)
- [Download & Installation](#download--installation)
- [How to Use](#how-to-use)
- [Technology Stack](#technology-stack)
- [Data Storage & Privacy](#data-storage--privacy)
- [Developer Setup](#developer-setup)
- [Project Structure](#project-structure)
- [Contributing](#contributing)
- [License](#license)
- [Credits](#credits)

---

## About

**TrackMyProgress** is a distraction-free, dark-mode Windows desktop application built for students, developers, and exam aspirants who want reliable study tracking without cloud accounts, subscriptions, or internet dependency.

Every subject, timer state, session duration, and note is stored directly on your computer using a local SQLite database. On first launch, it comes pre-configured with four starter subjects (**DSA**, **Django**, **GATE 2027**, and **Engineering Mathematics**) that you can customize, archive, delete, or expand with unlimited custom subjects.

---

## Screenshots

> Add your actual application screenshots inside the `screenshots/` folder using the filenames below (or update the paths to match your files).

| Dashboard | Study Timer |
| :---: | :---: |
| ![Dashboard Preview](screenshots/dashboard.png) | ![Study Timer Preview](screenshots/timer.png) |
| *KPI cards, weekly activity bar chart & subject distribution* | *Per-subject `HH:MM:SS` stopwatch with controls* |

| My Subjects | Session History |
| :---: | :---: |
| ![My Subjects Preview](screenshots/subjects.png) | ![Session History Preview](screenshots/history.png) |
| *Custom subjects with icons, colors & archive support* | *Search, filter, sort & edit past session notes* |

| Settings & Backups |
| :---: |
| ![Settings Preview](screenshots/settings.png) |
| *Local SQLite info, backup/restore & CSV export* |

---

## Features

- **Custom Subject Management** — Create unlimited subjects with custom names, categories/descriptions, colors, and icons. Edit, archive/restore (preserving historical sessions), and safely delete subjects with confirmation.
- **Individual Study Stopwatch** — Dedicated per-subject stopwatch with accurate `HH:MM:SS` timestamp-based tracking (never loses accuracy or counts paused time).
- **Start, Pause, Resume & Stop Controls** — Enforces a single active study session globally, persists across UI refreshes, and recovers unfinished sessions if the app closes unexpectedly.
- **Automatic Session Notes** — Stopping a session automatically opens *"What did you learn today?"* so you can record a topic title and summary before saving, discarding, or canceling back to your active timer.
- **SQLite Local Database** — Fast, reliable, offline storage powered by `better-sqlite3` with WAL mode, foreign key constraints, and versioned migrations.
- **Study History & Analytics** — View all completed sessions in a clean table with search, subject filtering, local date-range filters, newest/oldest sorting, summary metrics, detailed view, and editable notes.
- **Dashboard & Weekly Charts** — Track Total Study Time, Today's Study Time, Completed Sessions, Active Subjects, Weekly Study Activity (bar chart), Subject Distribution (donut chart), and your latest 5 sessions.
- **Data Backup & CSV Export** — Export and restore validated `.sqlite` database backups (with integrity checks and overwrite confirmation) or export your complete study history as a UTF-8 `.csv` spreadsheet.

---

## Download & Installation

### Download for Windows

> **[Download the latest Windows installer (`TrackMyProgress Setup.exe`)](https://github.com/YOUR_USERNAME/TrackMyProgress/releases/latest)**

*(Replace `YOUR_USERNAME` with your GitHub username after publishing a release.)*

### Step-by-Step Installation

1. Go to the [Latest Release](https://github.com/YOUR_USERNAME/TrackMyProgress/releases/latest) page on GitHub.
2. Under **Assets**, click **`TrackMyProgress Setup.exe`** to download the installer.
3. Double-click the downloaded `.exe` file to launch the setup wizard.
4. Choose your preferred installation folder (or keep the default) and complete the installation.
   - Desktop and Start Menu shortcuts are created automatically.
   - Administrator privileges are **not** required (installs per-user).
5. Launch **TrackMyProgress** from your Desktop or Start Menu.

> **No extra setup required:** You do **not** need Node.js, programming knowledge, or an internet connection to run the installed application.

> **Note about Windows SmartScreen:** Because builds without a paid code-signing certificate are unsigned, Windows may show a *"Windows protected your PC"* SmartScreen prompt when running the installer. If you downloaded the installer from the official repository release page, click **More info → Run anyway** to proceed.

---

## How to Use

1. **Launch the application** — Open **TrackMyProgress**. Four starter subjects are automatically created on your first run, and you can add your own anytime under **My Subjects**.
2. **Select a subject** — Open **Study Timer** and choose a subject (or click **Start Studying** directly on any subject card from the **Dashboard**).
3. **Start the stopwatch** — Click **Start Studying**. Use **Pause**, **Resume**, or **Stop Session** whenever needed. Paused time is never counted toward your study total.
4. **Record session notes** — When you click **Stop Session**, the *"What did you learn today?"* dialog opens. Enter an optional topic title and notes, then click **Save Session** (or **Discard Session** / **Cancel**).
5. **Review your progress** — Head to the **Dashboard** to view your KPI totals, weekly study bar chart, subject distribution, and recent sessions. Use **Session History** to search, filter, or edit notes later.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, Vite, TypeScript, Tailwind CSS |
| **Desktop Shell** | Electron, Electron Builder |
| **Local Database** | SQLite, `better-sqlite3` |
| **Charts & Icons** | Recharts, Lucide React |

---

## Data Storage & Privacy

- **100% Local Storage** — All subjects, study sessions, timestamps, and notes are stored locally on your PC in:
  ```text
  %APPDATA%\trackmyprogress\trackmyprogress.sqlite
  ```
- **Zero Cloud or Paid Backends** — No account creation, login, telemetry, subscriptions, external APIs, or internet connection required.
- **Survives Updates** — Your database lives in your Windows user data directory, separate from the application binary, so updating or reinstalling does not wipe your progress.
- **Easy Backups** — Go to **Settings → Backup & Data Export** to create full `.sqlite` backups, restore validated backups, or export your study log as `.csv`.

---

## Developer Setup

If you want to run TrackMyProgress from source or contribute to development, make sure you have **Node.js** and **npm** installed.

```bash
# 1. Clone the repository
git clone https://github.com/YOUR_USERNAME/TrackMyProgress.git
cd TrackMyProgress

# 2. Install dependencies (rebuilds better-sqlite3 for Electron)
npm install

# 3. Start the app in development mode (Vite + Electron)
npm run dev

# 4. Build the Windows x64 NSIS installer (outputs to release/)
npm run build
```

Additional useful scripts:

```bash
# Run TypeScript type checks
npm run typecheck

# Compile and preview the production build without packaging
npm run preview
```

---

## Project Structure

```text
TrackMyProgress/
├── src/                  # React frontend (pages, components, hooks, types, utils, styles)
├── electron/             # Electron main process, sandboxed preload, SQLite database & IPC handlers
├── build/                # Packaging resources such as application icons (icon.ico, icon.png)
├── release/              # Output folder generated when running `npm run build` (NSIS installer)
├── screenshots/          # Documentation screenshots referenced in this README
├── index.html            # Vite HTML entry point
├── vite.config.ts        # Vite bundler configuration
├── tsconfig.json         # TypeScript config for the React renderer
├── tsconfig.electron.json# TypeScript config for the Electron process
├── electron-builder.yml  # Windows NSIS installer packaging configuration
└── package.json          # Project metadata, dependencies, and scripts
```

---

## Contributing

Contributions, bug reports, and feature suggestions are welcome!

1. **Reporting Issues** — Open an issue on [GitHub Issues](https://github.com/YOUR_USERNAME/TrackMyProgress/issues) with a clear description, steps to reproduce, expected vs. actual behavior, and your Windows version.
2. **Submitting Pull Requests**
   - Fork the repository and create a feature branch (`git checkout -b feat/your-feature`).
   - Make your changes following the existing TypeScript, React, and IPC separation guidelines.
   - Verify your changes with `npm run typecheck` and test in `npm run dev`.
   - Open a pull request describing what you changed and why.

---

## License

License has not yet been specified. Please check the repository root for a `LICENSE` file in the future before redistributing or modifying this project.

---

## Credits

TrackMyProgress is made possible by these excellent open-source projects:

- [Electron](https://www.electronjs.org/) & [Electron Builder](https://www.electron.build/)
- [React](https://react.dev/) & [Vite](https://vite.dev/)
- [TypeScript](https://www.typescriptlang.org/) & [Tailwind CSS](https://tailwindcss.com/)
- [SQLite](https://www.sqlite.org/) & [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
- [Recharts](https://recharts.org/) & [Lucide React](https://lucide.dev/)
