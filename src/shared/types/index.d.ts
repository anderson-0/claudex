export type ProviderName = 'claude' | 'cursor' | 'copilot' | 'gemini' | 'codex' | 'windsurf' | 'kiro' | 'zai';
export interface UsageData {
    sessionUsed: number;
    sessionLimit: number;
    sessionResetTime?: Date;
    weeklyUsed: number;
    weeklyLimit: number;
    weeklyResetTime?: Date;
    creditsUsed?: number;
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
    refreshInterval: number;
    showInDock: boolean;
    startAtLogin: boolean;
    theme: 'system' | 'light' | 'dark';
}
export interface ProviderSettings {
    enabled: boolean;
    authMethod?: 'oauth' | 'cookie' | 'cli' | 'token';
    credentials?: Record<string, string>;
}
export interface IPCChannels {
    'get-providers': () => ProviderStatus[];
    'get-settings': () => AppSettings;
    'save-settings': (settings: AppSettings) => void;
    'refresh-provider': (name: ProviderName) => ProviderStatus;
    'refresh-all': () => ProviderStatus[];
    'authenticate-provider': (name: ProviderName) => boolean;
    'open-settings': () => void;
    'quit-app': () => void;
}
export declare const defaultSettings: AppSettings;
