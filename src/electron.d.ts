export interface ElectronAPI {
  fetch: (url: string, options?: RequestInit) => Promise<{
    ok: boolean;
    status?: number;
    data?: any;
    error?: string;
  }>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
