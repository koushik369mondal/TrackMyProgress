import { ipcMain } from 'electron';
import {
  createSubject,
  deleteSubject,
  getAllSubjects,
  updateSubject,
} from '../database/subjects';
import {
  assertNonEmptyString,
  assertOptionalBoolean,
  assertOptionalHexColor,
  assertOptionalIcon,
  assertOptionalString,
  assertPositiveInt,
  fail,
  isPlainObject,
  ok,
} from './validation';

export function registerSubjectHandlers(): void {
  ipcMain.handle('subjects:getAll', (_event, includeArchived?: unknown) => {
    try {
      const flag = assertOptionalBoolean(includeArchived, 'includeArchived') ?? true;
      return ok(getAllSubjects(flag));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('subjects:create', (_event, payload: unknown) => {
    try {
      if (!isPlainObject(payload)) {
        throw new Error('Invalid subject data.');
      }
      const name = assertNonEmptyString(payload.name, 'Subject name', 80);
      const description = assertOptionalString(payload.description, 'Description', 240);
      const color = assertOptionalHexColor(payload.color);
      const icon = assertOptionalIcon(payload.icon);

      return ok(createSubject({ name, description, color, icon }));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('subjects:update', (_event, id: unknown, payload: unknown) => {
    try {
      const subjectId = assertPositiveInt(id, 'subject id');
      if (!isPlainObject(payload)) {
        throw new Error('Invalid subject update data.');
      }

      const name =
        payload.name !== undefined
          ? assertNonEmptyString(payload.name, 'Subject name', 80)
          : undefined;
      const description = assertOptionalString(payload.description, 'Description', 240);
      const color = assertOptionalHexColor(payload.color);
      const icon = assertOptionalIcon(payload.icon);
      const is_archived = assertOptionalBoolean(payload.is_archived, 'is_archived');

      return ok(updateSubject(subjectId, { name, description, color, icon, is_archived }));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('subjects:delete', (_event, id: unknown) => {
    try {
      const subjectId = assertPositiveInt(id, 'subject id');
      return ok(deleteSubject(subjectId));
    } catch (err) {
      return fail(err);
    }
  });
}
