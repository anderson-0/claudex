// Provider types
export type ProviderName =
  | 'claude'
  | 'cursor'
  | 'copilot'
  | 'gemini'
  | 'codex'
  | 'windsurf'
  | 'kiro'
  | 'zai';

export interface UsageData {
  sessionUsed: number;      // 0-100 percentage
  sessionLimit: number;     // Total session limit
  sessionResetTime?: Date;  // When session resets
  weeklyUsed: number;       // 0-100 percentage
  weeklyLimit: number;      // Total weekly limit
  weeklyResetTime?: Date;   // When weekly resets
  sonnetUsed?: number;      // 0-100 percentage for Claude Sonnet
  sonnetResetTime?: Date;   // When Sonnet limit resets
  creditsUsed?: number;     // For credit-based providers
  creditsTotal?: number;
  lastUpdated: Date;
}

export interface ProviderStatus {
  name: ProviderName;
  displayName: string;
  enabled: boolean;
  authenticated: boolean;
  usage?: UsageData;
  error?: string;
  hasIncident?: boolean;
  incidentMessage?: string;
}

export interface AppSettings {
  providers: Record<ProviderName, ProviderSettings>;
  refreshInterval: number;  // in seconds
  showInDock: boolean;
  startAtLogin: boolean;
  theme: 'system' | 'light' | 'dark';
}

export interface ProviderSettings {
  enabled: boolean;
  authMethod?: 'oauth' | 'cookie' | 'cli' | 'token' | 'apiKey';
  credentials?: Record<string, string>;
  apiKey?: string;  // For providers that support API key authentication
}

// IPC Channel types
export interface IPCChannels {
  'get-providers': () => ProviderStatus[];
  'get-settings': () => AppSettings;
  'save-settings': (settings: AppSettings) => void;
  'refresh-provider': (name: ProviderName) => ProviderStatus;
  'refresh-all': () => ProviderStatus[];
  'authenticate-provider': (name: ProviderName) => boolean;
  'open-settings': () => void;
  'quit-app': () => void;
  'set-cursor-api-key': (apiKey: string) => boolean;
  'get-cursor-api-key': () => string | null;
  'set-provider-api-key': (name: ProviderName, apiKey: string) => boolean;
  'get-provider-api-key': (name: ProviderName) => string | null;
  'switch-claude-account': () => boolean;
}

// Default settings
export const defaultSettings: AppSettings = {
  providers: {
    claude: { enabled: true, authMethod: 'cookie' },
    cursor: { enabled: true, authMethod: 'apiKey' },
    copilot: { enabled: false, authMethod: 'oauth' },
    gemini: { enabled: true, authMethod: 'apiKey' },
    codex: { enabled: true, authMethod: 'apiKey' },
    windsurf: { enabled: false, authMethod: 'cookie' },
    kiro: { enabled: false, authMethod: 'cli' },
    zai: { enabled: false, authMethod: 'token' },
  },
  refreshInterval: 300, // 5 minutes
  showInDock: false,
  startAtLogin: false,
  theme: 'system',
};
