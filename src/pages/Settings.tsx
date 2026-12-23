import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  FolderOpen,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { AppSettingsInfo } from '../types/session';
import type { UpdateState } from '../types/update';
import { formatFileSize } from '../utils/formatDuration';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { Loading } from '../components/common/Loading';
import { UpdateSection } from '../components/settings/UpdateSection';

interface SettingsProps {
  refreshToken: number;
  updateState: UpdateState;
  onCheckUpdates: () => Promise<void>;
  onDownloadUpdate: () => Promise<void>;
  onInstallUpdate: () => Promise<void>;
  onDataChanged: () => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export const Settings: React.FC<SettingsProps> = ({
  refreshToken,
  updateState,
  onCheckUpdates,
  onDownloadUpdate,
  onInstallUpdate,
  onDataChanged,
  onNotify,
}) => {
  const [info, setInfo] = useState<AppSettingsInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [exportingDb, setExportingDb] = useState(false);
  const [importingDb, setImportingDb] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetInput, setResetInput] = useState('');
  const [resetting, setResetting] = useState(false);

  const loadInfo = useCallback(async () => {
    try {
      const res = await window.trackMyProgress.settings.getInfo();
      if (res.success) {
        setInfo(res.data);
      } else {
        onNotify(res.error, 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadInfo();
  }, [loadInfo, refreshToken]);

  const handleCopyPath = async () => {
    if (!info) return;
    try {
      await navigator.clipboard.writeText(info.databasePath);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Unable to copy path to clipboard.', 'error');
    }
  };

  const handleOpenFolder = async () => {
    const res = await window.trackMyProgress.app.openDatabaseFolder();
    if (!res.success) {
      onNotify(res.error, 'error');
    }
  };

  const handleExportDb = async () => {
    setExportingDb(true);
    try {
      const res = await window.trackMyProgress.backup.export();
      if (!res.success) {
        onNotify(res.error, 'error');
      } else if (!res.data.canceled) {
        onNotify('Database backup exported successfully.');
      }
    } finally {
      setExportingDb(false);
    }
  };

  const handleImportDb = async () => {
    setImportingDb(true);
    try {
      const res = await window.trackMyProgress.backup.import();
      if (!res.success) {
        onNotify(res.error, 'error');
      } else if (!res.data.canceled) {
        onDataChanged();
        await loadInfo();
        onNotify(
          `Backup restored (${res.data.subjectCount} subjects, ${res.data.sessionCount} sessions).`
        );
      }
    } finally {
      setImportingDb(false);
    }
  };

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      const res = await window.trackMyProgress.backup.exportCsv();
      if (!res.success) {
        onNotify(res.error, 'error');
      } else if (!res.data.canceled) {
        onNotify(`Exported ${res.data.rowCount} session(s) to CSV.`);
      }
    } finally {
      setExportingCsv(false);
    }
  };

  const handleConfirmReset = async () => {
    if (resetInput.trim().toUpperCase() !== 'RESET') return;
    setResetting(true);
    try {
      const res = await window.trackMyProgress.settings.resetData();
      if (!res.success) {
        onNotify(res.error, 'error');
      } else {
        setShowResetModal(false);
        setResetInput('');
        onDataChanged();
        await loadInfo();
        onNotify('Application data has been reset to defaults.');
      }
    } finally {
      setResetting(false);
    }
  };

  if (loading || !info) {
    return <Loading label="Loading application settings…" />;
  }

  return (
    <div className="max-w-4xl space-y-6">
      {/* App & Database Info */}
      <section className="bg-[#12161E] border border-[#1E2430] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1A202B] flex items-center gap-2.5">
          <Database className="w-4 h-4 text-blue-400" />
          <div>
            <h2 className="text-sm font-semibold text-[#F1F3F9]">Application & Local Database</h2>
            <p className="text-xs text-[#64748B]">
              All data is stored exclusively on this computer with zero cloud sync.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-3.5 rounded-lg bg-[#0D1017] border border-[#1A202B]">
              <div className="text-[11px] text-[#64748B]">Version</div>
              <div className="mt-1 text-sm font-mono font-semibold text-[#F1F3F9]">
                v{info.version}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#0D1017] border border-[#1A202B]">
              <div className="text-[11px] text-[#64748B]">Stored Sessions</div>
              <div className="mt-1 text-sm font-mono font-semibold tabular-nums text-[#F1F3F9]">
                {info.totalSessions}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#0D1017] border border-[#1A202B]">
              <div className="text-[11px] text-[#64748B]">Total Subjects</div>
              <div className="mt-1 text-sm font-mono font-semibold tabular-nums text-[#F1F3F9]">
                {info.totalSubjects}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#0D1017] border border-[#1A202B]">
              <div className="text-[11px] text-[#64748B]">Database Size</div>
              <div className="mt-1 text-sm font-mono font-semibold tabular-nums text-[#F1F3F9]">
                {formatFileSize(info.fileSizeBytes)}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[#94A3B8]">Database Location</div>
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0 px-3 py-2.5 rounded-lg bg-[#0D1017] border border-[#1E2430] font-mono text-xs text-[#CBD5E1] truncate">
                {info.databasePath}
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleCopyPath()}
                icon={copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              >
                {copied ? 'Copied' : 'Copy'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleOpenFolder()}
                icon={<FolderOpen className="w-3.5 h-3.5" />}
              >
                Open Folder
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-emerald-400/90 bg-emerald-500/8 border border-emerald-500/20 px-3.5 py-2.5 rounded-lg">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Offline-first SQLite storage with WAL mode and foreign key integrity enabled. No
              internet connection, accounts, or subscriptions required.
            </span>
          </div>
        </div>
      </section>

      {/* Application Updates */}
      <UpdateSection
        updateState={updateState}
        onCheck={onCheckUpdates}
        onDownload={onDownloadUpdate}
        onInstallAndRestart={onInstallUpdate}
      />

      {/* Backup & Export */}
      <section className="bg-[#12161E] border border-[#1E2430] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1A202B]">
          <h2 className="text-sm font-semibold text-[#F1F3F9]">Backup & Data Export</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Create full database backups or export your study sessions for spreadsheets.
          </p>
        </div>

        <div className="divide-y divide-[#1A202B]">
          <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[#E2E8F0]">Export Database Backup</div>
              <div className="text-xs text-[#64748B] mt-0.5">
                Saves a complete SQLite copy with all subjects, sessions, notes, and timestamps.
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={exportingDb}
              onClick={() => void handleExportDb()}
              icon={<Download className="w-3.5 h-3.5" />}
            >
              Export .sqlite
            </Button>
          </div>

          <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[#E2E8F0]">Import Database Backup</div>
              <div className="text-xs text-[#64748B] mt-0.5">
                Validates SQLite integrity and schema before asking confirmation to replace data.
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={importingDb}
              onClick={() => void handleImportDb()}
              icon={<Upload className="w-3.5 h-3.5" />}
            >
              Import .sqlite
            </Button>
          </div>

          <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[#E2E8F0]">Export Sessions as CSV</div>
              <div className="text-xs text-[#64748B] mt-0.5">
                Generates a UTF-8 spreadsheet compatible with Excel and Google Sheets.
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={exportingCsv}
              onClick={() => void handleExportCsv()}
              icon={<FileSpreadsheet className="w-3.5 h-3.5" />}
            >
              Export .csv
            </Button>
          </div>
        </div>
      </section>

      {/* Danger Zone */}
      <section className="bg-[#12161E] border border-rose-500/20 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1E2430] flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-sm font-semibold text-rose-400">Reset Application Data</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Permanently deletes all study sessions and custom subjects, then restores the 4
              default subjects.
            </p>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setResetInput('');
              setShowResetModal(true);
            }}
            icon={<RotateCcw className="w-3.5 h-3.5" />}
          >
            Reset Data
          </Button>
        </div>
      </section>

      {/* Reset Confirmation Modal */}
      <Modal
        open={showResetModal}
        onClose={() => !resetting && setShowResetModal(false)}
        title="Reset All Application Data?"
        size="sm"
        closeOnBackdrop={!resetting}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-100 leading-relaxed">
              This will permanently erase <span className="font-semibold">{info.totalSessions}</span>{' '}
              study session(s) and <span className="font-semibold">{info.totalSubjects}</span>{' '}
              subject(s), then restore default subjects (DSA, Django, GATE 2027, Engineering
              Mathematics). Export a backup first if you want to keep your data.
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reset-confirm" className="block text-xs text-[#94A3B8]">
              Type <span className="font-mono font-semibold text-[#F1F3F9]">RESET</span> to confirm
            </label>
            <input
              id="reset-confirm"
              type="text"
              value={resetInput}
              onChange={(e) => setResetInput(e.target.value)}
              placeholder="RESET"
              className="w-full h-10 px-3 rounded-lg bg-[#0D1017] border border-[#242C3B] focus:border-rose-500 focus:outline-none text-sm font-mono text-[#F1F3F9] placeholder-[#475569]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#1E2430]">
            <Button
              variant="ghost"
              disabled={resetting}
              onClick={() => setShowResetModal(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={resetting}
              disabled={resetInput.trim().toUpperCase() !== 'RESET'}
              onClick={() => void handleConfirmReset()}
            >
              Permanently Reset Data
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
