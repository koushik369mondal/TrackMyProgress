import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

const api = {
  subjects: {
    getAll: (includeArchived = true) => ipcRenderer.invoke('subjects:getAll', includeArchived),
    create: (data: { name: string; description?: string; color?: string; icon?: string }) =>
      ipcRenderer.invoke('subjects:create', data),
    update: (
      id: number,
      data: {
        name?: string;
        description?: string;
        color?: string;
        icon?: string;
        is_archived?: boolean;
      }
    ) => ipcRenderer.invoke('subjects:update', id, data),
    delete: (id: number) => ipcRenderer.invoke('subjects:delete', id),
  },
  sessions: {
    getAll: (filters?: {
      subjectId?: number | null;
      search?: string;
      dateFrom?: string;
      dateTo?: string;
      sortOrder?: 'newest' | 'oldest';
    }) => ipcRenderer.invoke('sessions:getAll', filters),
    getById: (id: number) => ipcRenderer.invoke('sessions:getById', id),
    getActive: () => ipcRenderer.invoke('sessions:getActive'),
    start: (subjectId: number) => ipcRenderer.invoke('sessions:start', subjectId),
    pause: (sessionId: number) => ipcRenderer.invoke('sessions:pause', sessionId),
    resume: (sessionId: number) => ipcRenderer.invoke('sessions:resume', sessionId),
    stop: (
      sessionId: number,
      notesOrPayload: string | { notes: string; topic?: string },
      topic?: string
    ) => ipcRenderer.invoke('sessions:stop', sessionId, notesOrPayload, topic),
    discard: (sessionId: number) => ipcRenderer.invoke('sessions:discard', sessionId),
    updateNotes: (
      id: number,
      notesOrPayload: string | { notes: string; topic?: string },
      topic?: string
    ) => ipcRenderer.invoke('sessions:updateNotes', id, notesOrPayload, topic),
    delete: (id: number) => ipcRenderer.invoke('sessions:delete', id),
  },
  dashboard: {
    getStatistics: () => ipcRenderer.invoke('dashboard:getStatistics'),
  },
  settings: {
    getInfo: () => ipcRenderer.invoke('settings:getInfo'),
    resetData: () => ipcRenderer.invoke('settings:resetData'),
  },
  backup: {
    export: () => ipcRenderer.invoke('backup:export'),
    import: () => ipcRenderer.invoke('backup:import'),
    exportCsv: () => ipcRenderer.invoke('backup:exportCsv'),
  },
  app: {
    openDatabaseFolder: () => ipcRenderer.invoke('app:openDatabaseFolder'),
  },
  updates: {
    getState: () => ipcRenderer.invoke('updates:getState'),
    check: () => ipcRenderer.invoke('updates:check'),
    download: () => ipcRenderer.invoke('updates:download'),
    installAndRestart: (options?: { confirmActiveSession?: boolean }) =>
      ipcRenderer.invoke('updates:installAndRestart', options),
    onStateChange: (callback: (state: unknown) => void) => {
      const listener = (_event: IpcRendererEvent, nextState: unknown) => {
        callback(nextState);
      };
      ipcRenderer.on('updates:stateChanged', listener);
      return () => {
        ipcRenderer.removeListener('updates:stateChanged', listener);
      };
    },
  },
};

contextBridge.exposeInMainWorld('trackMyProgress', api);
