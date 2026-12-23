<div align="center">

# TrackMyProgress

### **Track Your Time. Measure Your Progress.**

An offline-first cross-platform desktop study progress tracker for **Windows** and **macOS**, designed to help you manage subjects, track focused study sessions, record learning notes, and visualize your progress — completely free and 100% local.

[![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011%20(x64)-0078D6?style=flat-square&logo=windows&logoColor=white)](#windows)
[![macOS](https://img.shields.io/badge/macOS-Intel%20%7C%20Apple%20Silicon-000000?style=flat-square&logo=apple&logoColor=white)](#macos)
[![Offline First](https://img.shields.io/badge/Mode-100%25%20Offline-10B981?style=flat-square)](#data-storage--privacy)
[![Database](https://img.shields.io/badge/Database-SQLite%20(Local)-003B57?style=flat-square&logo=sqlite&logoColor=white)](#data-storage--privacy)
[![Electron](https://img.shields.io/badge/Electron-Desktop-47848F?style=flat-square&logo=electron&logoColor=white)](#technology-stack)
[![React](https://img.shields.io/badge/React-TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](#technology-stack)

[Download Latest Release](https://github.com/koushik369mondal/TrackMyProgress/releases/latest) · [How to Use](#how-to-use) · [Developer Setup](#developer-setup) · [Report an Issue](https://github.com/koushik369mondal/TrackMyProgress/issues)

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
- [macOS Code Signing & Notarization](#macos-code-signing--notarization)
- [Project Structure](#project-structure)
- [Contributing](#contributing)
- [License](#license)
- [Credits](#credits)

---

## About

**TrackMyProgress** is a distraction-free, dark-mode desktop application for **Windows** and **macOS**, built for students, developers, and exam aspirants who want reliable study tracking without cloud accounts, subscriptions, or internet dependency.

Every subject, timer state, session duration, and note is stored directly on your computer using a local SQLite database. On first launch, it comes pre-configured with four starter subjects (**DSA**, **Django**, **GATE 2027**, and **Engineering Mathematics**) that you can customize, archive, delete, or expand with unlimited custom subjects.

---

## Screenshots

| Dashboard | Study Timer |
| :---: | :---: |
| ![Dashboard](src/screenshots/dashboard.png) | ![Study Timer](src/screenshots/timer.png) |
| *KPI cards, weekly activity bar chart & subject distribution* | *Per-subject `HH:MM:SS` stopwatch with controls* |

| My Subjects | Session History |
| :---: | :---: |
| ![My Subjects](src/screenshots/subjects.png) | ![Session History](src/screenshots/history.png) |
| *Custom subjects with icons, colors & archive support* | *Search, filter, sort & edit past session notes* |

| Settings & Backups |
| :---: |
| ![Settings](src/screenshots/settings.png) |
| *Local SQLite info, updates, backup/restore & CSV export* |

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

> **Latest Release:** [github.com/koushik369mondal/TrackMyProgress/releases/latest](https://github.com/koushik369mondal/TrackMyProgress/releases/latest)

### Windows

**Supported:** Windows 10 & Windows 11 (`x64`)

1. Go to the [Latest Release](https://github.com/koushik369mondal/TrackMyProgress/releases/latest) page.
2. Under **Assets**, download **`TrackMyProgress-Setup.exe`**.
3. Double-click the installer and follow the setup wizard.
   - Desktop and Start Menu shortcuts are created automatically.
   - Administrator privileges are **not** required (installs per-user).
4. Launch **TrackMyProgress** from your Desktop or Start Menu.

> **Windows SmartScreen:** Unsigned builds may trigger a *"Windows protected your PC"* prompt. If downloaded from the official release page, click **More info → Run anyway**.

### macOS

**Supported:** Apple Silicon (`arm64`) and Intel (`x64`) Macs

1. Go to the [Latest Release](https://github.com/koushik369mondal/TrackMyProgress/releases/latest) page.
2. Under **Assets**, download the DMG matching your Mac:
   - Apple Silicon (M1 / M2 / M3 / M4): **`TrackMyProgress-macOS-arm64.dmg`**
   - Intel: **`TrackMyProgress-macOS-x64.dmg`**
3. Open the downloaded `.dmg` file and drag **TrackMyProgress** into your **Applications** folder.
4. Launch **TrackMyProgress** from Applications or Spotlight.

> **macOS Gatekeeper:** Unsigned/unnotarized development builds may display a prompt saying the app *"cannot be opened because the developer cannot be verified."* If you trust the source, go to **System Settings → Privacy & Security** and click **Open Anyway** (or right-click the app → **Open** on older macOS versions).

> **No extra setup required:** Neither platform requires Node.js, programming knowledge, or an internet connection to run the installed application.

---

## How to Use

1. **Launch the application** — Open **TrackMyProgress**. Four starter subjects are automatically created on your first run, and you can add your own anytime under **My Subjects**.
2. **Select a subject** — Open **Study Timer** and choose a subject (or click **Start Studying** directly on any subject card from the **Dashboard**).
3. **Start the stopwatch** — Click **Start Studying**. Use **Pause**, **Resume**, or **Stop Session** whenever needed. Paused time is never counted toward your study total.
4. **Record session notes** — When you click **Stop Session**, the *"What did you learn today?"* dialog opens. Enter an optional topic title and notes, then click **Save Session** (or **Discard Session** / **Cancel**).
5. **Review your progress** — Head to the **Dashboard** to view your KPI totals, weekly study bar chart, subject distribution, and recent sessions. Use **Session History** to search, filter, or edit notes later.

### Keyboard Shortcuts

| Action | Windows / Linux | macOS |
| :--- | :--- | :--- |
| **Zoom In** | `Ctrl + Plus` / `Ctrl + Shift + =` / `Ctrl + =` / `Ctrl + Numpad +` | `Cmd + Plus` / `Cmd + Shift + =` / `Cmd + =` / `Cmd + Numpad +` |
| **Zoom Out** | `Ctrl + -` / `Ctrl + Numpad -` | `Cmd + -` / `Cmd + Numpad -` |
| **Reset Zoom (100%)** | `Ctrl + 0` / `Ctrl + Numpad 0` | `Cmd + 0` / `Cmd + Numpad 0` |

Zoom stays within **50%–200%** and works globally across all pages without interfering with typing inside input fields.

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

- **100% Local Storage** — All subjects, study sessions, timestamps, and notes are stored locally on your machine via Electron's `userData` directory:
  - **Windows:** `%APPDATA%\trackmyprogress\trackmyprogress.sqlite`
  - **macOS:** `~/Library/Application Support/trackmyprogress/trackmyprogress.sqlite`
- **Zero Cloud or Paid Backends** — No account creation, login, telemetry, subscriptions, external APIs, or internet connection required.
- **Survives Updates** — Your database lives in your OS user data directory, separate from the application binary, so updating or reinstalling does not wipe your progress.
- **Easy Backups** — Go to **Settings → Backup & Data Export** to create full `.sqlite` backups, restore validated backups, or export your study log as `.csv`.

---

## Developer Setup

If you want to run TrackMyProgress from source or build installers yourself, make sure you have **Node.js** and **npm** installed.

```bash
# 1. Clone the repository
git clone https://github.com/koushik369mondal/TrackMyProgress.git
cd TrackMyProgress

# 2. Install dependencies (rebuilds better-sqlite3 for Electron)
npm install

# 3. Start the app in development mode (Vite + Electron)
npm run dev

# 4. Run TypeScript type checks
npm run typecheck

# 5. Preview production build without packaging
npm run preview
```

### Build Scripts

| Command | Output | Notes |
| :--- | :--- | :--- |
| `npm run build` | Current platform | Runs `build:win` on Windows or `build:mac` on macOS |
| `npm run build:win` | `release/windows/` | Builds `TrackMyProgress-Setup.exe`, `.blockmap`, and `latest.yml` (`x64` NSIS) |
| `npm run build:mac` | `release/mac/` | Must be run on **macOS**; builds `x64` & `arm64` `.dmg`, `.zip`, and `latest-mac.yml` |
| `npm run build:all` | `release/windows/` (+ `release/mac/` on macOS) | Packages Windows, and macOS when executed on a macOS host |
| `npm run publish` | GitHub Releases | Builds & uploads artifacts for the current host (requires `GH_TOKEN`) |

> **Important:** Native SQLite (`better-sqlite3`) rebuilds, DMG creation, Apple code signing, and notarization for macOS **must** run on macOS (for example, a Mac or a GitHub Actions `macos-latest` runner). Running `npm run build:mac` on Windows will stop with a clear message instead of producing a broken binary.

---

## macOS Code Signing & Notarization

Distributing a signed and notarized macOS application (without Gatekeeper warnings) requires an **Apple Developer Program** account.

No credentials or certificates are hardcoded in this repository. When running `npm run build:mac` on macOS:

- **Unsigned development build:** Simply run `npm run build:mac` with no signing environment variables set. Signing and notarization are automatically skipped (`CSC_IDENTITY_AUTO_DISCOVERY=false`).
- **Signed & notarized release build:** Provide credentials securely via environment variables (or CI secrets):

  **Code Signing (Developer ID Application certificate):**
  - `CSC_LINK` — Base64-encoded `.p12` certificate or path to certificate file
  - `CSC_KEY_PASSWORD` — Password for the `.p12` certificate
  - *(Alternatively, `CSC_NAME` matching a certificate already installed in macOS Keychain)*

  **Notarization (choose one method):**
  1. *App Store Connect API Key (recommended for CI):*
     - `APPLE_API_KEY` — Path to `.p8` API key file
     - `APPLE_API_KEY_ID` — Key ID
     - `APPLE_API_ISSUER` — Issuer ID
  2. *Apple ID + App-Specific Password:*
     - `APPLE_ID`
     - `APPLE_APP_SPECIFIC_PASSWORD`
     - `APPLE_TEAM_ID`
  3. *Keychain Profile:*
     - `APPLE_KEYCHAIN_PROFILE`

Hardened Runtime and entitlements for Electron JIT, `better-sqlite3`, updater networking, and file dialogs are configured in [build/entitlements.mac.plist](build/entitlements.mac.plist).

---

## Project Structure

```text
TrackMyProgress/
├── src/                  # React frontend (pages, components, hooks, types, utils, styles, screenshots/)
├── electron/             # Electron main process, native menus, sandboxed preload, SQLite & IPC handlers
├── scripts/
│   └── build.js          # Cross-platform build & packaging orchestrator
├── build/                # App icons (icon.ico, icon.png) and macOS entitlements (entitlements.mac.plist)
├── release/
│   ├── windows/          # Generated Windows NSIS installer, .blockmap, and latest.yml
│   └── mac/              # Generated macOS DMG, ZIP, and latest-mac.yml (built on macOS)
├── index.html            # Vite HTML entry point
├── vite.config.ts        # Vite bundler configuration
├── tsconfig.json         # TypeScript config for the React renderer
├── tsconfig.electron.json# TypeScript config for the Electron process
├── electron-builder.yml  # Cross-platform Windows & macOS packaging configuration
└── package.json          # Project metadata, dependencies, and scripts
```

---

## Contributing

Contributions, bug reports, and feature suggestions are welcome!

1. **Reporting Issues** — Open an issue on [GitHub Issues](https://github.com/koushik369mondal/TrackMyProgress/issues) with a clear description, steps to reproduce, expected vs. actual behavior, and your OS version (Windows/macOS).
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
