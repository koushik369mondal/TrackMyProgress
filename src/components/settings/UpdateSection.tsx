import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { UpdateState } from '../../types/update';
import { formatLocalDateTime } from '../../utils/dateUtils';
import { formatFileSize } from '../../utils/formatDuration';
import { Button } from '../common/Button';

interface UpdateSectionProps {
  updateState: UpdateState;
  onCheck: () => Promise<void>;
  onDownload: () => Promise<void>;
  onInstallAndRestart: () => Promise<void>;
}

export const UpdateSection: React.FC<UpdateSectionProps> = ({
  updateState,
  onCheck,
  onDownload,
  onInstallAndRestart,
}) => {
  const { status, currentVersion, availableVersion, releaseNotes, progress, error, lastCheckedAt } =
    updateState;

  const isChecking = status === 'checking';
  const isDownloading = status === 'downloading';
  const isAvailable = status === 'available';
  const isDownloaded = status === 'downloaded';

  return (
    <section className="bg-[#12161E] border border-[#1E2430] rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-[#1A202B] flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-purple-400" />
          <div>
            <h2 className="text-sm font-semibold text-[#F1F3F9]">Application Updates</h2>
            <p className="text-xs text-[#64748B]">
              Check GitHub Releases for new versions of TrackMyProgress.
            </p>
          </div>
        </div>

        <Button
          variant="secondary"
          size="sm"
          loading={isChecking}
          disabled={isDownloading || isDownloaded}
          onClick={() => void onCheck()}
          icon={<RefreshCw className="w-3.5 h-3.5" />}
        >
          {isChecking ? 'Checking…' : 'Check for Updates'}
        </Button>
      </div>

      <div className="p-6 space-y-4">
        {/* Current version row */}
        <div className="flex items-center justify-between gap-4 p-3.5 rounded-lg bg-[#0D1017] border border-[#1A202B]">
          <div>
            <div className="text-[11px] text-[#64748B]">Current Version</div>
            <div className="mt-0.5 text-sm font-mono font-semibold text-[#F1F3F9]">
              v{currentVersion}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[#64748B]">Last Checked</div>
            <div className="mt-0.5 text-xs text-[#94A3B8] tabular-nums">
              {lastCheckedAt ? formatLocalDateTime(lastCheckedAt) : 'Not checked yet'}
            </div>
          </div>
        </div>

        {/* Up to date */}
        {status === 'not-available' && (
          <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-emerald-500/8 border border-emerald-500/20 text-xs text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>You&apos;re up to date with the latest available version (v{currentVersion}).</span>
          </div>
        )}

        {/* Update Available */}
        {isAvailable && availableVersion && (
          <div className="p-4 rounded-xl bg-blue-500/8 border border-blue-500/25 space-y-3">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div className="text-sm font-semibold text-[#F1F3F9]">
                  Update Available: v{availableVersion}
                </div>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  A newer version is ready to download from GitHub Releases. Your local SQLite
                  database and study history will be preserved.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void onDownload()}
                icon={<Download className="w-3.5 h-3.5" />}
              >
                Download Update
              </Button>
            </div>

            {releaseNotes && (
              <div className="p-3 rounded-lg bg-[#0D1017] border border-[#1E2430] text-xs text-[#CBD5E1] whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">
                {releaseNotes}
              </div>
            )}
          </div>
        )}

        {/* Downloading Progress */}
        {isDownloading && (
          <div className="p-4 rounded-xl bg-[#0D1017] border border-[#242C3B] space-y-2.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-[#F1F3F9]">
                Downloading update{availableVersion ? ` v${availableVersion}` : ''}…
              </span>
              <span className="font-mono tabular-nums text-blue-400 font-semibold">
                {(progress?.percent ?? 0).toFixed(1)}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-[#171C26] overflow-hidden border border-[#1E2430]">
              <div
                className="h-full bg-blue-500 transition-all duration-150 ease-out"
                style={{ width: `${Math.min(100, Math.max(0, progress?.percent ?? 0))}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#64748B] font-mono tabular-nums">
              <span>
                {progress && progress.total > 0
                  ? `${formatFileSize(progress.transferred)} / ${formatFileSize(progress.total)}`
                  : 'Preparing download…'}
              </span>
              <span>
                {progress && progress.bytesPerSecond > 0
                  ? `${formatFileSize(progress.bytesPerSecond)}/s`
                  : ''}
              </span>
            </div>
          </div>
        )}

        {/* Downloaded / Ready to Install */}
        {isDownloaded && (
          <div className="p-4 rounded-xl bg-emerald-500/8 border border-emerald-500/25 flex items-center justify-between gap-4 flex-wrap">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Update{availableVersion ? ` v${availableVersion}` : ''} Ready to Install
                </span>
              </div>
              <p className="text-xs text-[#94A3B8]">
                Click below to restart and apply the update. Your SQLite database, notes, and
                sessions remain untouched.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void onInstallAndRestart()}
              icon={<RotateCw className="w-3.5 h-3.5" />}
            >
              Install and Restart
            </Button>
          </div>
        )}

        {/* Error state */}
        {status === 'error' && error && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-500/8 border border-amber-500/25 text-xs text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="leading-relaxed">{error}</div>
          </div>
        )}

        <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#475569] shrink-0" />
          <span>
            Updates are verified with electron-updater SHA-512 checksums from GitHub Releases.
            Active study sessions are never interrupted without your confirmation.
          </span>
        </div>
      </div>
    </section>
  );
};
