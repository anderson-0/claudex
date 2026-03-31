import { contextBridge, ipcRenderer } from 'electron';
import { AppSettings, ProviderName, ProviderStatus } from '../shared/types';

// Expose protected methods that allow the renderer process to use
// ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('api', {
  getProviders: (): Promise<ProviderStatus[]> => {
    return ipcRenderer.invoke('get-providers');
  },

  getSettings: (): Promise<AppSettings> => {
    return ipcRenderer.invoke('get-settings');
  },

  saveSettings: (settings: AppSettings): Promise<void> => {
    return ipcRenderer.invoke('save-settings', settings);
  },

  refreshProvider: (name: ProviderName): Promise<ProviderStatus> => {
    return ipcRenderer.invoke('refresh-provider', name);
  },

  refreshAll: (): Promise<ProviderStatus[]> => {
    return ipcRenderer.invoke('refresh-all');
  },

  authenticateProvider: (name: ProviderName): Promise<boolean> => {
    return ipcRenderer.invoke('authenticate-provider', name);
  },

  quitApp: (): Promise<void> => {
    return ipcRenderer.invoke('quit-app');
  },

  setCursorApiKey: (apiKey: string): Promise<boolean> => {
    return ipcRenderer.invoke('set-cursor-api-key', apiKey);
  },

  getCursorApiKey: (): Promise<string | null> => {
    return ipcRenderer.invoke('get-cursor-api-key');
  },

  setProviderApiKey: (name: ProviderName, apiKey: string): Promise<boolean> => {
    return ipcRenderer.invoke('set-provider-api-key', name, apiKey);
  },

  getProviderApiKey: (name: ProviderName): Promise<string | null> => {
    return ipcRenderer.invoke('get-provider-api-key', name);
  },

  switchClaudeAccount: (): Promise<boolean> => {
    return ipcRenderer.invoke('switch-claude-account');
  },

  openSettings: (): Promise<void> => {
    return ipcRenderer.invoke('open-settings');
  },

  // Listen for events from main process
  onProviderUpdate: (callback: (providers: ProviderStatus[]) => void) => {
    ipcRenderer.on('provider-update', (_, providers) => callback(providers));
    return () => {
      ipcRenderer.removeAllListeners('provider-update');
    };
  },
});

// Type definitions for the exposed API
declare global {
  interface Window {
    api: {
      getProviders: () => Promise<ProviderStatus[]>;
      getSettings: () => Promise<AppSettings>;
      saveSettings: (settings: AppSettings) => Promise<void>;
      refreshProvider: (name: ProviderName) => Promise<ProviderStatus>;
      refreshAll: () => Promise<ProviderStatus[]>;
      authenticateProvider: (name: ProviderName) => Promise<boolean>;
      quitApp: () => Promise<void>;
      setCursorApiKey: (apiKey: string) => Promise<boolean>;
      getCursorApiKey: () => Promise<string | null>;
      setProviderApiKey: (name: ProviderName, apiKey: string) => Promise<boolean>;
      getProviderApiKey: (name: ProviderName) => Promise<string | null>;
      switchClaudeAccount: () => Promise<boolean>;
      openSettings: () => Promise<void>;
      onProviderUpdate: (
        callback: (providers: ProviderStatus[]) => void
      ) => () => void;
    };
  }
}
