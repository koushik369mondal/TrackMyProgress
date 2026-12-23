import { useCallback, useEffect, useState } from 'react';
import type { InstallUpdateResult, UpdateState } from '../types/update';

const INITIAL_UPDATE_STATE: UpdateState = {
  status: 'idle',
  currentVersion: '1.0.0',
  availableVersion: null,
  releaseDate: null,
  releaseNotes: null,
  progress: null,
  error: null,
  lastCheckedAt: null,
  isPackaged: false,
};

interface UseUpdaterOptions {
  onNotify?: (message: string, type?: 'success' | 'error') => void;
}

export function useUpdater(options: UseUpdaterOptions = {}) {
  const [state, setState] = useState<UpdateState>(INITIAL_UPDATE_STATE);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);
  const [pendingInstallConfirm, setPendingInstallConfirm] = useState<
    InstallUpdateResult['activeSession'] | null
  >(null);

  useEffect(() => {
    let active = true;

    void window.trackMyProgress.updates.getState().then((res) => {
      if (active && res.success) {
        setState(res.data);
      }
    });

    const unsubscribe = window.trackMyProgress.updates.onStateChange((nextState) => {
      if (active) {
        setState(nextState);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const checkForUpdates = useCallback(async () => {
    try {
      const res = await window.trackMyProgress.updates.check();
      if (!res.success) {
        options.onNotify?.(res.error, 'error');
        return null;
      }
      setState(res.data);
      if (res.data.status === 'not-available') {
        options.onNotify?.('TrackMyProgress is up to date.');
      } else if (res.data.status === 'available' && res.data.availableVersion) {
        setDismissedVersion(null);
        options.onNotify?.(`Update v${res.data.availableVersion} is available.`);
      } else if (res.data.status === 'error' && res.data.error) {
        options.onNotify?.(res.data.error, 'error');
      }
      return res.data;
    } catch (err) {
      options.onNotify?.(
        err instanceof Error ? err.message : 'Unable to check for updates.',
        'error'
      );
      return null;
    }
  }, [options]);

  const downloadUpdate = useCallback(async () => {
    try {
      const res = await window.trackMyProgress.updates.download();
      if (!res.success) {
        options.onNotify?.(res.error, 'error');
        return null;
      }
      setState(res.data);
      if (res.data.status === 'downloaded' && res.data.availableVersion) {
        setDismissedVersion(null);
        options.onNotify?.(
          `Update v${res.data.availableVersion} downloaded and ready to install.`
        );
      }
      return res.data;
    } catch (err) {
      options.onNotify?.(
        err instanceof Error ? err.message : 'Failed to download update.',
        'error'
      );
      return null;
    }
  }, [options]);

  const installAndRestart = useCallback(
    async (confirmActiveSession = false) => {
      try {
        const res = await window.trackMyProgress.updates.installAndRestart({
          confirmActiveSession,
        });
        if (!res.success) {
          options.onNotify?.(res.error, 'error');
          return;
        }
        if (res.data.requiresConfirmation && res.data.activeSession) {
          setPendingInstallConfirm(res.data.activeSession);
          return;
        }
        setPendingInstallConfirm(null);
      } catch (err) {
        options.onNotify?.(
          err instanceof Error ? err.message : 'Failed to install update.',
          'error'
        );
      }
    },
    [options]
  );

  const dismissBanner = useCallback(() => {
    if (state.availableVersion) {
      setDismissedVersion(state.availableVersion);
    }
  }, [state.availableVersion]);

  const showBanner =
    (state.status === 'available' || state.status === 'downloaded') &&
    state.availableVersion !== null &&
    state.availableVersion !== dismissedVersion;

  return {
    state,
    showBanner,
    pendingInstallConfirm,
    cancelInstallConfirm: () => setPendingInstallConfirm(null),
    checkForUpdates,
    downloadUpdate,
    installAndRestart,
    dismissBanner,
  };
}
