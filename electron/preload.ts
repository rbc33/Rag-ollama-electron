import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  fetch: (url: string, options?: RequestInit) => ipcRenderer.invoke('fetch', url, options),
});
