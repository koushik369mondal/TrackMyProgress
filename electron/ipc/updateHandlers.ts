import { ipcMain } from 'electron';
import {
  checkForUpdates,
  downloadUpdate,
  getUpdateState,
  installAndRestart,
} from '../updater';
import { assertOptionalBoolean, fail, isPlainObject, ok } from './validation';

export function registerUpdateHandlers(): void {
  ipcMain.handle('updates:getState', () => {
    try {
      return ok(getUpdateState());
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('updates:check', async () => {
    try {
      return ok(await checkForUpdates(false));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('updates:download', async () => {
    try {
      return ok(await downloadUpdate());
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('updates:installAndRestart', (_event, options?: unknown) => {
    try {
      let confirmActiveSession = false;
      if (options !== undefined && options !== null) {
        if (!isPlainObject(options)) {
          throw new Error('Invalid install options.');
        }
        confirmActiveSession =
          assertOptionalBoolean(options.confirmActiveSession, 'confirmActiveSession') ?? false;
      }
      return ok(installAndRestart(confirmActiveSession));
    } catch (err) {
      return fail(err);
    }
  });
}
