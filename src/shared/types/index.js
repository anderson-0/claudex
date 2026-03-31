"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultSettings = void 0;
// Default settings
exports.defaultSettings = {
    providers: {
        claude: { enabled: true, authMethod: 'cookie' },
        cursor: { enabled: true, authMethod: 'cookie' },
        copilot: { enabled: false, authMethod: 'oauth' },
        gemini: { enabled: false, authMethod: 'oauth' },
        codex: { enabled: false, authMethod: 'cli' },
        windsurf: { enabled: false, authMethod: 'cookie' },
        kiro: { enabled: false, authMethod: 'cli' },
        zai: { enabled: false, authMethod: 'token' },
    },
    refreshInterval: 300, // 5 minutes
    showInDock: false,
    startAtLogin: false,
    theme: 'system',
};
