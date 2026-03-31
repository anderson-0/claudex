# CodexBar Electron - Main Process Scout Report

**Date**: 2026-01-27
**Scope**: Electron Main Process Architecture
**Files Analyzed**: 4 core files + types/manager

---

## Executive Summary

CodexBar is a cross-platform menu bar app monitoring AI coding assistant usage limits. The main process implements a **lightweight tray-based UI with multi-provider support**. Key design: single-window popup UI (click tray to show/hide), background provider manager, secure IPC bridge to renderer.

**Security Model**: Context isolation enabled, nodeIntegration disabled, preload script mediates all renderer-to-main communication.

---

## 1. Main Process Architecture

### Entry Point: `src/main/index.ts` (390 lines)

**Class**: `LumexApp` - Singleton managing entire lifecycle

#### Initialization Flow
```
app.requestSingleInstanceLock()
  ↓
LumexApp.init()
  ├─ app.whenReady()
  ├─ createTray()
  ├─ setupIPC()
  └─ startAutoRefresh()
```

#### Core Properties
| Property | Type | Purpose |
|----------|------|---------|
| `tray` | Tray &#124; null | System tray icon (macOS menu bar, Windows taskbar) |
| `popupWindow` | BrowserWindow &#124; null | 360x550px popup showing usage stats |
| `settingsWindow` | BrowserWindow &#124; null | 600x500px settings UI (React) |
| `store` | Store<AppSettings> | Electron-store for persistent config |
| `providerManager` | ProviderManager | Manages 8 AI providers (Claude, Cursor, etc.) |
| `trayIconGenerator` | TrayIconGenerator | Renders usage bars into tray icon |
| `refreshInterval` | NodeJS.Timeout &#124; null | Auto-refresh timer (default: 5 mins) |

#### Key Methods

**`init()`** - Bootstrap app
- Hide macOS dock icon if `!showInDock` setting
- Wait for electron ready
- Create tray + IPC handlers
- Start auto-refresh loop
- Fetch initial provider data

**`createTray()`** - System tray setup
- Load platform-specific icon (iconTemplate.png on macOS, icon.ico on Windows, tray-icon-22.png on Linux)
- Resize to 22x22 (except Windows .ico which supports multiple resolutions)
- Left-click: toggle popup window
- Right-click: context menu (Settings, Quit)

**`togglePopup(trayBounds)`** - Smart window positioning
- Show/hide popup window on tray click
- Auto-position below menu bar (macOS), above taskbar (Windows), smart detect Linux
- Keep within screen bounds
- Center horizontally on tray icon
- 4px margin from tray

**`createPopupWindow()`** - Popup UI
```
BrowserWindow {
  width: 360, height: 550
  frame: false           // borderless
  transparent: true      // custom styling
  vibrancy: 'popover'    // macOS blur effect
  skipTaskbar: true      // don't show in taskbar
  alwaysOnTop: true
  
  webPreferences: {
    nodeIntegration: false      // SECURITY
    contextIsolation: true      // SECURITY
    preload: path.join(__dirname, 'preload.js')
  }
}
```

**`createPopupWindow()` continued**
- Load: `../renderer/popup.html`
- Hide on blur (click outside)
- Prevent destroy on close, just hide (reuse window)
- Don't destroy during app quit

**`openSettings()`** - Settings window
```
BrowserWindow {
  width: 600, height: 500
  title: 'Lumex Settings'
  resizable: false
  maximizable: false
  
  Load:
    - Dev: http://localhost:5173 (Vite dev server with HMR)
    - Production: ../renderer/index.html (built React)
}
```

- Focus if already open (singleton)
- Show macOS dock icon when open
- Hide dock icon on close (if setting disabled)

**`updateTrayIcon()`** - Dynamic icon rendering
- Calculate average session/weekly usage from authenticated providers
- Generate new icon with TrayIconGenerator
- Update tray display (real-time visual feedback)

**`refreshAllProviders()`** - Data refresh
- Call `providerManager.refreshAll()` (parallel provider updates)
- Update tray icon with new data
- Send `provider-update` event to popup window (WebContents)

**`startAutoRefresh()`** - Background polling
- Get refresh interval from store (default 300s = 5 min)
- Set `setInterval()` loop
- Cancel previous interval if changing settings

**`cleanup()`** - Resource cleanup
- Set `isQuitting` flag (prevents hide-instead-of-close)
- Clear refresh interval
- Destroy windows (prevent memory leaks)
- Destroy tray

**`quit()`** - Clean shutdown
- Call cleanup()
- app.quit()

#### Single Instance Lock
```typescript
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) app.quit();
```
Prevents multiple app instances. First instance wins, subsequent launches are no-ops.

#### Platform-Specific Behavior
| OS | Icon | Positioning | Dock | Vibrancy |
|----|------|-------------|------|----------|
| macOS | iconTemplate.png (22x22) | Below menu bar, centered | Can hide | popover blur |
| Windows | icon.ico (multi-res) | Above taskbar, centered | N/A | N/A |
| Linux | tray-icon-22.png | Smart detect top/bottom | N/A | N/A |

#### App Lifecycle Events
```typescript
app.on('window-all-closed', () => {
  // Keep running in tray (don't quit)
});

app.on('before-quit', () => {
  // cleanup() is called via quit() method
});
```

---

## 2. Tray & Menu Bar System

### Tray Icon Design: `src/main/utils/tray-icon.ts` (206 lines)

**Class**: `TrayIconGenerator` - Dynamic PNG tray icon generator

#### Icon Specification
- **Size**: 22x22px (1x) → 44x44px (2x for retina)
- **Format**: PNG with RGBA
- **Display**: Two vertical bars showing session/weekly usage

#### Visual Design
```
[████░░]  Session (filled based on %)
[██░░░░]  Weekly

Colors:
├─ Green: 0-49% (52, 199, 89)
├─ Yellow: 50-74% (255, 204, 0)
├─ Orange: 75-89% (255, 149, 0)
└─ Red: 90-100% (255, 59, 48)
```

#### Key Methods

**`generate(sessionPercent, weeklyPercent): NativeImage`**
- Input: two 0-100 percentages
- Output: Electron NativeImage (can be used with tray.setImage())
- Process:
  1. Create RGBA buffer
  2. Render bars (pixel-by-pixel)
  3. Encode PNG
  4. Return NativeImage at 2x scale factor

**`createIconBuffer(session, weekly): Buffer`**
- Draw RGBA pixel data
- Bar width: 6px
- Bar spacing: 4px
- Bar height: 40px (44-4 margin)
- Calculate fill height based on percentage
- Color based on percentage (via `getColorForPercent()`)

**`getColorForPercent(percent): {r, g, b}`**
- Red zone (90+): Critical
- Orange zone (75-89): Warning
- Yellow zone (50-74): Moderate
- Green zone (0-49): Good

**`createSimplePNG(rgba, width, height): Buffer`**
- Manual PNG encoding (no external dependencies)
- Structure:
  ```
  [PNG Signature] → [IHDR Chunk] → [IDAT Chunk] → [IEND Chunk]
  ```
- Uses zlib for compression

**PNG Implementation Details**
- IHDR: 13 bytes (width, height, bit depth=8, color=RGBA, etc.)
- IDAT: Compressed image data (filter byte + RGBA rows)
- CRC32: Custom implementation for chunk integrity
- Compatible with standard PNG readers

---

## 3. Cookie Reading System

### Browser Cookie Reader: `src/main/utils/cookies.ts` (390 lines)

**Class**: `CookieReader` - Cross-platform browser cookie extraction

#### Security Considerations
⚠️ **Note**: This utility reads encrypted browser cookies. Requires careful handling of sensitive data.

#### Supported Browsers
| Browser | Platform | Status | Notes |
|---------|----------|--------|-------|
| Chrome | macOS/Windows/Linux | ✅ Encrypted | AES-128-CBC |
| Firefox | macOS/Windows/Linux | ✅ Plain text | SQLite |
| Safari | macOS | ❌ Not impl | Binary format |

#### Cookie Data Structure
```typescript
interface Cookie {
  name: string;           // e.g., "sessionKey"
  value: string;          // decrypted cookie value
  domain: string;         // e.g., ".claude.ai"
  path: string;           // cookie path
  expires: number;        // Unix timestamp
  httpOnly: boolean;      // JS-accessible?
  secure: boolean;        // HTTPS-only?
}
```

#### Chrome Cookie Reading

**Path Resolution**
```
macOS:   ~/Library/Application Support/Google/Chrome/Default/Cookies
Windows: ~/AppData/Local/Google/Chrome/User Data/Default/Network/Cookies
Linux:   ~/.config/google-chrome/Default/Cookies
```

**Process**
1. Locate Chrome cookie database (SQLite)
2. Copy to temp file (avoid Chrome lock)
3. Query: `SELECT ... FROM cookies WHERE host_key LIKE ?`
4. Decrypt encrypted_value based on platform
5. Clean up temp file
6. Return cookie array

**Chrome Decryption by Platform**

*macOS* (AES-128-CBC):
- Get key from macOS Keychain: `security find-generic-password -s "Chrome Safe Storage"`
- Derive key: PBKDF2(result, salt="saltysalt", iterations=1003, length=16)
- Skip 'v10' prefix (3 bytes)
- Decipher with IV = 16 spaces
- Remove PKCS7 padding manually
- Extract printable ASCII (handles corrupted data)

*Windows* (DPAPI):
- ⚠️ Requires native binding (not implemented)
- Would use Windows Data Protection API

*Linux* (AES-128-CBC):
- Fallback password: "peanuts" (hardcoded if no keyring)
- Otherwise: retrieve from GNOME Keyring / KWallet
- Same PBKDF2 + AES-128-CBC as macOS

**Chrome Time Conversion**
```typescript
chromeTimeToUnix(chromeTime: number): number {
  // Chrome stores as microseconds since Jan 1, 1601
  // Convert to Unix (seconds since Jan 1, 1970)
  const epochDiff = 11644473600;
  return Math.floor(chromeTime / 1000000) - epochDiff;
}
```

#### Firefox Cookie Reading

**Path Resolution**
```
macOS:   ~/Library/Application Support/Firefox/Profiles
Windows: ~/AppData/Roaming/Mozilla/Firefox/Profiles
Linux:   ~/.mozilla/firefox
```

**Process**
1. Find profile directory (ends with `.default` or `.default-release`)
2. Query: `SELECT ... FROM moz_cookies WHERE host LIKE ?`
3. Return cookies (no decryption needed - plain text in SQLite)

#### Cascade Order
1. Try Chrome first
2. Fall back to Firefox
3. Fall back to Safari (not implemented)

#### API Methods

**`async getCookies(domain: string): Promise<Cookie[]>`**
- Auto-try Chrome → Firefox → Safari

**`async getCookie(domain: string, name: string): Promise<Cookie | null>`**
- Find specific cookie by domain + name

**`async getChromeCookies(domain: string)`** - Chrome-only
**`async getFirefoxCookies(domain: string)`** - Firefox-only
**`async getSafariCookies(domain: string)`** - macOS-only (not implemented)

#### Caching
```typescript
let chromeKeyCache: Buffer | null = null;  // Cache macOS Keychain lookups
```
Stores derived PBKDF2 key to avoid repeated Keychain queries.

#### Error Handling
- Returns empty array on any error (fail-safe)
- Logs errors to console for debugging
- Handles corrupted/unencrypted cookies gracefully

---

## 4. IPC Communication Bridge

### Preload Script: `src/main/preload.ts` (90 lines)

**Purpose**: Securely expose main process methods to renderer (React UI)

#### Security Architecture
```
Renderer (React)
    ↓ (can only call window.api.*)
Preload (contextBridge - ISOLATED)
    ↓ (ipcRenderer.invoke/on)
Main Process (LumexApp + ProviderManager)
```

**Context Isolation**: ✅ Enabled
- Renderer cannot access ipcRenderer directly
- Must go through `window.api` facade
- Preload runs in isolated context

#### Exposed API Methods

**Query Data** (invoke → handle)
```typescript
getProviders(): Promise<ProviderStatus[]>
  → ipcMain.handle('get-providers', () => 
      this.providerManager.getAll()
  )

getSettings(): Promise<AppSettings>
  → ipcMain.handle('get-settings', () => 
      this.store.store
  )

getProviderApiKey(name: ProviderName): Promise<string | null>
getProviderApiKey(name): string | null (cursor/codex/gemini)
getCursorApiKey(): Promise<string | null>
```

**Mutations** (invoke → handle)
```typescript
saveSettings(settings: AppSettings): Promise<void>
  → ipcMain.handle('save-settings', (_, settings) => {
      this.store.store = settings;
      this.providerManager.updateSettings(settings);
      this.startAutoRefresh();
      this.updateTrayIcon();
    })

refreshProvider(name: ProviderName): Promise<ProviderStatus>
  → refresh single provider

refreshAll(): Promise<ProviderStatus[]>
  → refresh all enabled providers

authenticateProvider(name: ProviderName): Promise<boolean>
  → trigger OAuth/cookie-based auth flow

setCursorApiKey(apiKey: string): Promise<boolean>
setProviderApiKey(name, apiKey): Promise<boolean>
getProviderApiKey(name): Promise<string | null>

switchClaudeAccount(): Promise<boolean>
  → Clear cached token, trigger re-auth
```

**System Actions**
```typescript
quitApp(): Promise<void>
  → this.quit()

openSettings(): Promise<void>
  → this.openSettings()
```

#### Event Listeners (on → send)

**Push Notifications** (main → renderer)
```typescript
onProviderUpdate(callback: (providers: ProviderStatus[]) => void)
  → ipcRenderer.on('provider-update', (_, providers) => 
      callback(providers)
  )
  → Called when popupWindow.webContents.send('provider-update', ...)
  → Returns unsubscribe function
```

**Timing**: Sent after each `refreshAllProviders()` call.

#### Type Safety
```typescript
declare global {
  interface Window {
    api: {
      getProviders: () => Promise<ProviderStatus[]>;
      // ... full type definitions
    };
  }
}
```

Full TypeScript support in React components.

---

## 5. Data Types & Settings

### Shared Types: `src/shared/types/index.ts`

#### Provider Names (8 providers)
```typescript
type ProviderName = 
  'claude' | 'cursor' | 'copilot' | 'gemini' | 
  'codex' | 'windsurf' | 'kiro' | 'zai'
```

#### Usage Data Structure
```typescript
interface UsageData {
  sessionUsed: number;        // 0-100 percentage
  sessionLimit: number;       // total tokens/requests
  sessionResetTime?: Date;
  
  weeklyUsed: number;         // 0-100 percentage
  weeklyLimit: number;
  weeklyResetTime?: Date;
  
  sonnetUsed?: number;        // Claude Sonnet-specific
  sonnetResetTime?: Date;
  
  creditsUsed?: number;       // Credit-based providers
  creditsTotal?: number;
  
  lastUpdated: Date;
}
```

#### Provider Status
```typescript
interface ProviderStatus {
  name: ProviderName;
  displayName: string;
  enabled: boolean;
  authenticated: boolean;
  usage?: UsageData;
  error?: string;
  hasIncident?: boolean;      // Service status
  incidentMessage?: string;
}
```

#### Settings Structure
```typescript
interface AppSettings {
  providers: Record<ProviderName, ProviderSettings>;
  refreshInterval: number;    // seconds (default: 300)
  showInDock: boolean;        // macOS only
  startAtLogin: boolean;      // future feature
  theme: 'system' | 'light' | 'dark';
}

interface ProviderSettings {
  enabled: boolean;
  authMethod?: 'oauth' | 'cookie' | 'cli' | 'token' | 'apiKey';
  credentials?: Record<string, string>;
  apiKey?: string;            // For Cursor/Codex/Gemini
}
```

#### Default Settings
```typescript
{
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
  refreshInterval: 300,
  showInDock: false,
  startAtLogin: false,
  theme: 'system',
}
```

---

## 6. Provider Manager System

### Provider Orchestration: `src/main/providers/manager.ts`

**Class**: `ProviderManager` - Central hub for provider lifecycle

#### Architecture
```
ProviderManager (singleton)
├─ ClaudeProvider (extends BaseProvider)
├─ CursorProvider (extends BaseProvider)
├─ CopilotProvider (extends BaseProvider)
├─ CodexProvider (extends BaseProvider)
└─ GeminiProvider (extends BaseProvider)
```

#### Initialization
- On construct, creates all 5 provider instances
- Applies settings from electron-store
- Sets API keys for providers that support them

#### Key Operations

**`refreshAll(): Promise<ProviderStatus[]>`**
- Get all enabled providers
- Refresh in parallel (Promise.all)
- Catch errors per-provider (don't fail all if one fails)
- Add disabled providers to results
- Return full status array

**`refresh(name): Promise<ProviderStatus | null>`**
- Single provider refresh

**`authenticate(name): Promise<boolean>`**
- Trigger auth flow for specified provider

**`switchClaudeAccount(): Promise<boolean>`**
- Clear Claude token cache
- Trigger re-authentication

**API Key Management**
```typescript
setCursorApiKey(apiKey: string | null): boolean
setProviderApiKey(name, apiKey): boolean
getProviderApiKey(name): string | null

// Persists to electron-store
```

**Settings Updates**
```typescript
updateSettings(settings: AppSettings)
  → Iterate all providers
  → Call setEnabled() for each
  → Update API keys for Cursor/Codex/Gemini
```

---

## 7. Key Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `electron` | ^27.0 | Desktop framework |
| `electron-store` | ^10.0 | Persistent config (JSON) |
| `better-sqlite3` | ^9.0 | Read Chrome/Firefox cookies |
| `zlib` (built-in) | Node.js | PNG compression |
| `crypto` (built-in) | Node.js | AES-128-CBC decryption |

---

## 8. Security Analysis

### Strengths
✅ Context isolation enabled (renderer sandboxed)
✅ nodeIntegration disabled (no require() in renderer)
✅ Preload script mediates all communication
✅ No eval() or dynamic code execution
✅ Cookie decryption stays in main process
✅ Single instance lock (no privilege escalation)

### Considerations
⚠️ **Browser Cookie Access**: Reads encrypted Chrome cookies from disk
- Requires local file access (normal for desktop apps)
- Passwords stored in system Keychain (macOS) or config (Linux)

⚠️ **Cleartext Firefox Cookies**: Firefox stores cookies unencrypted in SQLite
- Acceptable: user has already granted Firefox file access

⚠️ **No DPAPI on Windows**: Windows crypto decryption not implemented
- Currently skipped; would need native binding

---

## 9. Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      System Tray (22x22)                    │
│  ┌─────────────────────────────────────────────────────────┐│
│  │  Left-click: togglePopup() / Right-click: context menu  ││
│  └─────────────────────────────────────────────────────────┘│
└──────────────────────┬──────────────────────────────────────┘
                       │
        ┌──────────────┴──────────────┐
        ↓                             ↓
   Popup Window              Settings Window
  (popup.html)             (index.html + React)
   360 x 550px              600 x 500px
        │                             │
        └──────────────┬──────────────┘
                       │
                ┌──────↓─────────────────────┐
                │   Preload Script           │
                │  (contextBridge.api.*)    │
                └──────┬─────────────────────┘
                       │
        ┌──────────────┴──────────────┐
        ↓                             ↓
   IPC Invoke                   IPC Send
  (request-response)        (provider-update)
        │                             ↑
        ↓                             │
  ┌─────────────────────────────────────┐
  │        Main Process (LumexApp)       │
  │                                      │
  │  ├─ setupIPC() handlers             │
  │  ├─ ProviderManager                 │
  │  │  ├─ refreshAll() [parallel]      │
  │  │  ├─ authenticate()               │
  │  │  └─ API key management           │
  │  │                                  │
  │  └─ startAutoRefresh() [every 5m]   │
  │                                      │
  └────────┬────────────────────────────┘
           │
        ┌──┴─────────────────────────────┐
        ↓                                ↓
   Provider System              Browser Cookies
  ├─ ClaudeProvider     ←──┐    (Chrome/Firefox)
  ├─ CursorProvider        │    .claude.ai domain
  ├─ CopilotProvider       │    session tokens
  ├─ CodexProvider     ────→
  └─ GeminiProvider    CookieReader utility
                       ├─ Chrome (AES-128-CBC)
                       ├─ Firefox (plain text)
                       └─ Safari (not impl)
```

---

## 10. File Structure Summary

```
src/main/
├─ index.ts                  # LumexApp (main entry, 390 lines)
├─ preload.ts                # IPC bridge (90 lines)
├─ providers/
│  ├─ manager.ts             # ProviderManager (202 lines)
│  ├─ base.ts                # BaseProvider (interface)
│  ├─ claude.ts              # ClaudeProvider
│  ├─ cursor.ts              # CursorProvider
│  ├─ copilot.ts             # CopilotProvider
│  ├─ codex.ts               # CodexProvider
│  └─ gemini.ts              # GeminiProvider
└─ utils/
   ├─ cookies.ts             # CookieReader (390 lines)
   └─ tray-icon.ts           # TrayIconGenerator (206 lines)

src/shared/
└─ types/
   └─ index.ts               # Type definitions (86 lines)
```

---

## 11. Unresolved Questions / Future Considerations

- **Windows DPAPI**: Why not implemented? Requires `node-dpapi` dependency?
- **Safari Cookie Support**: Is binary cookie parsing planned?
- **`startAtLogin` Setting**: Marked in defaults but no implementation visible
- **BaseProvider Interface**: What methods does each provider implement? (Not shown in scout)
- **Error Recovery**: How do providers handle transient failures? Retry logic?
- **Settings Persistence**: Where does electron-store save data? (platform-specific paths?)

---

**Report Generated**: 2026-01-27 22:30 UTC
**Analyst**: Claude Code Scout
