# System Architecture

## Overview

Lumex is an Electron-based system tray application with a two-tier UI (popup widget + settings window) that monitors AI coding assistant usage in real-time. The app runs as a singleton instance and uses a provider-based plugin architecture to support multiple AI services.

## Process Architecture

```
macOS/Windows/Linux
│
├── System Tray
│   └── Lumex Icon (dynamic dual-progress-bar PNG)
│       ├── Click → Toggle Popup Widget
│       └── Right-click → Context menu
│
├── Electron Main Process (Node.js)
│   ├── LumexApp (singleton)
│   │   ├── Tray Management
│   │   ├── Window Lifecycle
│   │   └── IPC Server
│   │
│   ├── ProviderManager
│   │   ├── Provider Orchestration
│   │   ├── Auto-Refresh (5min interval)
│   │   └── Data Caching
│   │
│   ├── Provider Implementations
│   │   ├── BaseProvider (abstract)
│   │   ├── ClaudeProvider (OAuth)
│   │   ├── CursorProvider (Cookies + API Key)
│   │   ├── CopilotProvider (Device Flow)
│   │   ├── GeminiProvider (API Key)
│   │   └── CodexProvider (Billing API)
│   │
│   └── Utilities
│       ├── TrayIconGenerator (PNG rendering)
│       ├── CookieReader (Chrome/Firefox)
│       └── KeychainManager (OAuth tokens)
│
├── Popup Window (360px × 600px)
│   └── React Component (popup.tsx)
│       ├── Tab Navigation
│       ├── Usage Display
│       └── Quick Actions
│
└── Settings Window (500px × 700px)
    └── React Component (App.tsx)
        ├── Provider Management
        ├── Credential Input
        ├── App Settings
        └── About/Version
```

## Component Interaction Flow

### User Views Popup
```
1. User clicks tray icon
2. Electron main: LumexApp.togglePopup()
3. Show/position PopupWindow near tray
4. Renderer requests: ipcRenderer.invoke('get-providers')
5. IPC Main: ProviderManager.getAll()
6. Each provider returns cached or fresh UsageData
7. React renders tabs with usage bars
8. User sees current status
```

### Auto-Refresh Cycle
```
Every 5 minutes (configurable):
1. LumexApp.startAutoRefresh()
2. Calls ProviderManager.refreshAll()
3. Each provider fetches fresh data
4. Tray icon updated with new status
5. If popup visible, send update via IPC
6. React re-renders with new data
7. Store updated timestamp
```

### Add New Provider Credential
```
1. User opens Settings → Provider → "Add API Key"
2. Modal shows input field
3. User pastes credential
4. Submit → ipcRenderer.invoke('set-provider-api-key', name, key)
5. IPC Main stores in electron-store (encrypted)
6. Provider instance reloads credential
7. IPC Main calls provider.authenticate()
8. Return success/error to renderer
9. React shows status update
```

## Provider Architecture

### BaseProvider Interface
```typescript
abstract class BaseProvider {
  protected store: Store<AppSettings>;
  protected name: ProviderName;
  protected displayName: string;
  protected authMethod: 'oauth' | 'cookie' | 'apiKey' | 'cli' | 'token';

  abstract authenticate(): Promise<boolean>;
  abstract getUsage(): Promise<UsageData | null>;
  abstract logout(): Promise<void>;

  protected mapResponse(raw: any): UsageData {
    // Transform provider response to standard format
  }
}
```

### Provider Types by Auth Method

| Auth Method | Providers | Flow |
|------------|-----------|------|
| OAuth | Claude, Copilot | Keychain storage, refresh tokens |
| Cookies | Cursor, Windsurf | Read from Chrome/Firefox, re-auth on expiry |
| API Key | Gemini, Codex | Store in settings, use directly in headers |
| CLI | Kiro | Execute CLI tool, parse output |
| Token | Zai | Store in settings, refresh if needed |

### Usage Data Format
```typescript
interface UsageData {
  sessionUsed: number;        // 0-100%
  sessionLimit: number;       // Total tokens/requests
  sessionResetTime?: Date;    // When session resets

  weeklyUsed: number;         // 0-100%
  weeklyLimit: number;
  weeklyResetTime?: Date;

  sonnetUsed?: number;        // Claude-specific
  sonnetResetTime?: Date;

  creditsUsed?: number;       // Credit-based providers
  creditsTotal?: number;

  lastUpdated: Date;          // When data was fetched
}
```

## IPC Bridge

### Exposed Channels (16 methods)
```typescript
interface IPCChannels {
  // Provider data
  'get-providers': () => ProviderStatus[];
  'refresh-provider': (name: ProviderName) => ProviderStatus;
  'refresh-all': () => ProviderStatus[];

  // Authentication
  'authenticate-provider': (name: ProviderName) => boolean;
  'switch-claude-account': () => boolean;

  // Credentials
  'set-cursor-api-key': (apiKey: string) => boolean;
  'get-cursor-api-key': () => string | null;
  'set-provider-api-key': (name: ProviderName, apiKey: string) => boolean;
  'get-provider-api-key': (name: ProviderName) => string | null;

  // Settings
  'get-settings': () => AppSettings;
  'save-settings': (settings: AppSettings) => void;

  // UI Control
  'open-settings': () => void;
  'quit-app': () => void;
}
```

### Preload Script
```typescript
// Secure IPC bridge with context isolation
contextBridge.exposeInMainWorld('electron', {
  ipcRenderer: {
    invoke: (channel, ...args) => {
      // Validate channel name
      if (!ALLOWED_CHANNELS.includes(channel)) {
        throw new Error(`Invalid IPC channel: ${channel}`);
      }
      return ipcRenderer.invoke(channel, ...args);
    },
  },
});
```

## State Management

### Electron Store (Persistent)
```typescript
// Stores: ~/.config/Lumex/settings.json (encrypted)
{
  "providers": {
    "claude": { "enabled": true, "authMethod": "oauth" },
    "cursor": { "enabled": true, "authMethod": "apiKey" },
    ...
  },
  "refreshInterval": 300,
  "showInDock": false,
  "startAtLogin": false,
  "theme": "system"
}
```

### Memory State (Provider Manager)
```typescript
// Cache with timestamps
private providerCache: Map<ProviderName, {
  data: ProviderStatus;
  timestamp: number;
}>;

// Auto-refresh every 5 minutes
private refreshInterval: NodeJS.Timeout;

// Credentials cached from store
private credentials: Map<ProviderName, string>;
```

### React State (UI)
```typescript
// Popup/Settings windows
const [providers, setProviders] = useState<ProviderStatus[]>([]);
const [settings, setSettings] = useState<AppSettings>(defaultSettings);
const [loading, setLoading] = useState(false);
const [activeTab, setActiveTab] = useState<ProviderName>('claude');
```

## Security Architecture

### Credential Storage
```
Credential Type      Storage Method          Access
──────────────────────────────────────────────────────
OAuth Token          System Keychain         Via native APIs
API Key              electron-store          Read/write in main
Cookie               Chrome/Firefox          Read-only, in-memory
```

### Process Isolation
```
Renderer Process          Main Process
────────────────────────────────────────
No node access    ←→  IPC Bridge      ←→  Full Node.js access
No file system    ←→  (typed)         ←→  File access
No native APIs    ←→  Preload.ts      ←→  Native APIs
                      (whitelisted)       Keychain, FS
```

### Data Flow Security
```
User Input (Renderer)
    ↓
IPC validation (Preload)
    ↓
Main process type-check
    ↓
Sanitize/encrypt if needed
    ↓
Pass to provider
    ↓
Provider uses securely (no logging)
    ↓
Return result to renderer
```

## Tray Icon Generation

### Dynamic Icon System
The tray icon is a PNG generated in real-time showing provider status:

```
┌─────────────────┐
│  Provider Name  │
│  [========  ]   │  Session bar
│  [======    ]   │  Weekly bar
└─────────────────┘

Colors:
Green (0-70%)  → #22c55e
Yellow (70-90%) → #f59e0b
Red (90%+)     → #ef4444
```

### Icon Rendering (Canvas-based)
```typescript
class TrayIconGenerator {
  generateIcon(providers: ProviderStatus[]): Buffer {
    // Use canvas to draw PNG
    // Each provider gets 2 progress bars
    // Bar fill color based on usage percentage
    // Return as Buffer for tray.setImage()
  }
}
```

## Window Management

### Popup Window
- Size: 360px × 600px (fixed)
- Position: Near tray icon (platform-specific)
- Behavior: Toggle visible/hidden on tray click
- Close: Click X or click outside
- Persistent: No (created/destroyed on toggle)

### Settings Window
- Size: 500px × 700px (resizable)
- Position: Center screen
- Behavior: Single instance (reuse if already open)
- Close: Window close button
- Persistent: Yes (minimize/restore behavior)

### Window Lifecycle
```
App startup
├── Create tray
├── Create settings window (hidden)
└── Wait for user interaction

User clicks tray
├── If popup exists and visible → hide
├── If popup exists but hidden → show
└── If popup doesn't exist → create and show

User opens settings
├── If window exists → focus
└── If doesn't exist → create and show

App quit
├── Save window state
├── Close all windows
├── Destroy tray
└── Clear intervals
```

## Data Flow Diagrams

### Usage Data Fetch
```
┌─────────┐
│ Trigger │ (timer or user click)
└────┬────┘
     │
     ▼
┌──────────────────┐
│ ProviderManager  │
│  .refreshAll()   │
└────┬─────────────┘
     │
     ├──▶ ClaudeProvider.getUsage()
     │    └──▶ OAuth token check
     │        └──▶ API call
     │            └──▶ Parse response
     │
     ├──▶ CursorProvider.getUsage()
     │    └──▶ Cookie read
     │        └──▶ API call
     │
     └──▶ ...other providers
     │
     ▼
┌──────────────────────┐
│ ProviderStatus[]     │
│ (with timestamps)    │
└──┬───────────────────┘
   │
   ├──▶ Update tray icon
   │
   └──▶ Send to renderer via IPC
        └──▶ React re-renders UI
```

### Settings Save
```
┌────────────────┐
│ User in React  │
│ Changes theme  │
└────┬───────────┘
     │
     ▼
┌──────────────────────────┐
│ ipcRenderer.invoke()     │
│ 'save-settings'          │
└────┬─────────────────────┘
     │
     ▼
┌──────────────────────────┐
│ IPC Main Handler         │
│ Validate AppSettings     │
└────┬─────────────────────┘
     │
     ▼
┌──────────────────────────┐
│ electron-store.set()     │
│ Update ~/.config/Lumex   │
└────┬─────────────────────┘
     │
     ▼
┌──────────────────────────┐
│ Return success to render │
│ React updates local state│
└──────────────────────────┘
```

## Performance Considerations

### Refresh Strategy
- Default: 5-minute interval (configurable)
- Min: 1 minute (to prevent rate limiting)
- Max: 60 minutes
- Requests made in parallel for all providers
- Results cached with timestamps

### Memory Management
- Destroy popup window after close (not hide)
- Clear provider cache on logout
- Limit history to last 24 hours
- Lazy-load provider tabs (render on demand)

### Network Optimization
- Request timeout: 10 seconds
- Exponential backoff on failed requests
- Request deduplication (coalesce concurrent requests)
- Cache results locally (don't re-fetch within 30s)

## Scaling Considerations

### Adding New Providers
1. Extend `BaseProvider` class
2. Implement `authenticate()` and `getUsage()`
3. Add provider name to `ProviderName` type
4. Register in `ProviderManager.providers`
5. Add UI in `popup.tsx` and `App.tsx`

### Multi-Account Support
- Store multiple credentials per provider
- Add account switching UI
- Maintain separate usage data per account
- Extend `ProviderStatus` with account identifier

### Data Persistence
- Current: Only settings in electron-store
- Future: SQLite for usage history (better-sqlite3 ready)
- Timeline charts for trend analysis
