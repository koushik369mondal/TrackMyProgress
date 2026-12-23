import { ipcMain } from 'electron';
import {
  deleteSession,
  discardSession,
  getActiveSession,
  getSessionById,
  getSessions,
  pauseSession,
  resumeSession,
  startSession,
  stopSession,
  updateSessionNotes,
  type SessionFilters,
} from '../database/sessions';
import {
  assertOptionalDateString,
  assertOptionalString,
  assertPositiveInt,
  fail,
  isPlainObject,
  ok,
} from './validation';

function parseSessionFilters(raw: unknown): SessionFilters {
  if (raw === undefined || raw === null) return {};
  if (!isPlainObject(raw)) {
    throw new Error('Invalid session filters.');
  }

  let subjectId: number | null | undefined;
  if (raw.subjectId !== undefined && raw.subjectId !== null && raw.subjectId !== '') {
    subjectId = assertPositiveInt(raw.subjectId, 'subjectId filter');
  }

  const search = assertOptionalString(raw.search, 'Search query', 200);
  const dateFrom = assertOptionalDateString(raw.dateFrom, 'dateFrom');
  const dateTo = assertOptionalDateString(raw.dateTo, 'dateTo');

  let sortOrder: 'newest' | 'oldest' = 'newest';
  if (raw.sortOrder !== undefined) {
    if (raw.sortOrder !== 'newest' && raw.sortOrder !== 'oldest') {
      throw new Error('Invalid sortOrder: expected "newest" or "oldest".');
    }
    sortOrder = raw.sortOrder;
  }

  return { subjectId, search, dateFrom, dateTo, sortOrder };
}

export function registerSessionHandlers(): void {
  ipcMain.handle('sessions:getAll', (_event, filters?: unknown) => {
    try {
      const parsedFilters = parseSessionFilters(filters);
      return ok(getSessions(parsedFilters));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('sessions:getById', (_event, id: unknown) => {
    try {
      const sessionId = assertPositiveInt(id, 'session id');
      const session = getSessionById(sessionId);
      if (!session) {
        return fail(new Error('Session not found.'));
      }
      return ok(session);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('sessions:getActive', () => {
    try {
      return ok(getActiveSession());
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('sessions:start', (_event, subjectId: unknown) => {
    try {
      const validSubjectId = assertPositiveInt(subjectId, 'subject id');
      return ok(startSession(validSubjectId));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('sessions:pause', (_event, sessionId: unknown) => {
    try {
      const validId = assertPositiveInt(sessionId, 'session id');
      return ok(pauseSession(validId));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('sessions:resume', (_event, sessionId: unknown) => {
    try {
      const validId = assertPositiveInt(sessionId, 'session id');
      return ok(resumeSession(validId));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(
    'sessions:stop',
    (_event, sessionId: unknown, notesOrPayload?: unknown, topicArg?: unknown) => {
      try {
        const validId = assertPositiveInt(sessionId, 'session id');
        let notes = '';
        let topic = '';

        if (isPlainObject(notesOrPayload)) {
          notes = assertOptionalString(notesOrPayload.notes, 'Notes', 10000) ?? '';
          topic = assertOptionalString(notesOrPayload.topic, 'Topic', 160) ?? '';
        } else {
          notes = assertOptionalString(notesOrPayload, 'Notes', 10000) ?? '';
          topic = assertOptionalString(topicArg, 'Topic', 160) ?? '';
        }

        return ok(stopSession(validId, notes, topic));
      } catch (err) {
        return fail(err);
      }
    }
  );

  ipcMain.handle('sessions:discard', (_event, sessionId: unknown) => {
    try {
      const validId = assertPositiveInt(sessionId, 'session id');
      return ok(discardSession(validId));
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(
    'sessions:updateNotes',
    (_event, id: unknown, notesOrPayload?: unknown, topicArg?: unknown) => {
      try {
        const validId = assertPositiveInt(id, 'session id');
        let notes = '';
        let topic: string | undefined;

        if (isPlainObject(notesOrPayload)) {
          notes = assertOptionalString(notesOrPayload.notes, 'Notes', 10000) ?? '';
          topic = assertOptionalString(notesOrPayload.topic, 'Topic', 160);
        } else {
          notes = assertOptionalString(notesOrPayload, 'Notes', 10000) ?? '';
          topic = assertOptionalString(topicArg, 'Topic', 160);
        }

        return ok(updateSessionNotes(validId, notes, topic));
      } catch (err) {
        return fail(err);
      }
    }
  );

  ipcMain.handle('sessions:delete', (_event, id: unknown) => {
    try {
      const validId = assertPositiveInt(id, 'session id');
      return ok(deleteSession(validId));
    } catch (err) {
      return fail(err);
    }
  });
}
