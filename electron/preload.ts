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
    onAutoPaused: (callback: (payload: unknown) => void) => {
      const listener = (_event: IpcRendererEvent, payload: unknown) => {
        callback(payload);
      };
      ipcRenderer.on('sessions:autoPaused', listener);
      return () => {
        ipcRenderer.removeListener('sessions:autoPaused', listener);
      };
    },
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
  activity: {
    getStatus: () => ipcRenderer.invoke('activity:getStatus'),
    getDashboard: (date?: string) => ipcRenderer.invoke('activity:getDashboard', date),
    getSettings: () => ipcRenderer.invoke('activity:getSettings'),
    updateSettings: (payload: Record<string, unknown>) =>
      ipcRenderer.invoke('activity:updateSettings', payload),
    setEnabled: (enabled: boolean) => ipcRenderer.invoke('activity:setEnabled', enabled),
    pause: () => ipcRenderer.invoke('activity:pause'),
    resume: () => ipcRenderer.invoke('activity:resume'),
    requestPermission: () => ipcRenderer.invoke('activity:requestPermission'),
    getApplications: () => ipcRenderer.invoke('activity:getApplications'),
    getWebsites: () => ipcRenderer.invoke('activity:getWebsites'),
    updateApplicationRule: (id: number, payload: Record<string, unknown>) =>
      ipcRenderer.invoke('activity:updateApplicationRule', id, payload),
    updateWebsiteRule: (id: number, payload: Record<string, unknown>) =>
      ipcRenderer.invoke('activity:updateWebsiteRule', id, payload),
    addWebsiteRule: (payload: { domain: string; category: string; isExcluded?: boolean }) =>
      ipcRenderer.invoke('activity:addWebsiteRule', payload),
    reclassifySession: (id: number, payload: { category: string; applyAsRule?: boolean }) =>
      ipcRenderer.invoke('activity:reclassifySession', id, payload),
    clearHistory: () => ipcRenderer.invoke('activity:clearHistory'),
    onStatusChange: (callback: (status: unknown) => void) => {
      const listener = (_event: IpcRendererEvent, nextStatus: unknown) => {
        callback(nextStatus);
      };
      ipcRenderer.on('activity:statusChanged', listener);
      return () => {
        ipcRenderer.removeListener('activity:statusChanged', listener);
      };
    },
  },
};

contextBridge.exposeInMainWorld('trackMyProgress', api);
