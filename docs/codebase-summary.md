# Codebase Summary

## Project Structure Overview

Lumex is an Electron-based system tray application with a dual-process architecture (main + renderer) and a provider-based plugin system for multi-AI-provider support.

```
lumex/
├── src/
│   ├── main/              # Electron main process (Node.js)
│   │   ├── index.ts       # LumexApp singleton (390 lines)
│   │   ├── preload.ts     # IPC bridge with context isolation
│   │   ├── providers/     # Provider plugin architecture
│   │   │   ├── base.ts    # Abstract BaseProvider class
│   │   │   ├── manager.ts # ProviderManager orchestration
│   │   │   ├── claude.ts  # Claude OAuth implementation
│   │   │   ├── cursor.ts  # Cursor cookies + API key hybrid
│   │   │   ├── copilot.ts # GitHub Copilot device flow
│   │   │   ├── gemini.ts  # Gemini API key support
│   │   │   ├── codex.ts   # OpenAI billing API
│   │   │   └── index.ts   # Provider exports
│   │   └── utils/
│   │       ├── cookies.ts      # Browser cookie reader (Chrome/Firefox)
│   │       └── tray-icon.ts    # Canvas-based PNG icon generator
│   ├── renderer/          # React UI (Vite)
│   │   ├── main.tsx       # React root with StrictMode
│   │   ├── App.tsx        # Settings window component (373 lines)
│   │   ├── popup.tsx      # Popup widget component (438 lines)
│   │   ├── styles.css     # Settings styles (dark/light 405 lines)
│   │   └── popup.css      # Popup styles (light/dark 552 lines)
│   └── shared/
│       └── types/
│           ├── index.ts        # All TypeScript interfaces + default settings
│           └── index.d.ts      # Ambient types (window.electron declaration)
├── assets/               # App icons (icns, ico, png)
├── dist/                 # Compiled output
├── release/              # Built installers
├── scripts/              # Build helper scripts
├── plans/                # Implementation plans
├── .claude/              # Claude Code configuration
├── .gitignore
├── package.json          # Dependencies + build config
├── tsconfig.json         # TypeScript config (shared)
├── tsconfig.main.json    # TypeScript config (main process)
├── vite.config.ts        # Vite configuration
└── README.md
```

## Core Modules

### 1. Main Process (`src/main/index.ts`)

**Purpose**: Electron app lifecycle, window management, IPC server, tray integration

**Key Responsibilities**:
- LumexApp singleton pattern
- Single instance lock (prevent duplicates)
- Tray creation and icon updates
- Popup/Settings window lifecycle
- IPC handler setup
- Auto-refresh timer management
- App cleanup and shutdown

**Key Methods**:
- `init()` - Initialize app after Electron ready
- `createTray()` - Set up system tray
- `togglePopup(bounds)` - Show/hide quick view
- `openSettings()` - Show/focus settings window
- `refreshAllProviders()` - Fetch all provider data
- `setupIPC()` - Register 16 IPC handlers
- `cleanup()` - Destroy windows and resources

**Dependencies**:
- `electron` - App, BrowserWindow, Tray, Menu, ipcMain
- `electron-store` - Persistent settings storage
- `ProviderManager` - Orchestrate provider data
- `TrayIconGenerator` - Dynamic icon rendering

**Code Quality**:
- Well-structured singleton
- Resource cleanup in destructor
- Clear window lifecycle management
- Type-safe IPC definitions

---

### 2. Provider System

#### BaseProvider (`src/main/providers/base.ts`)
**Purpose**: Abstract base class defining provider interface

**Interface**:
```typescript
abstract getUsage(): Promise<UsageData | null>
abstract authenticate(): Promise<boolean>
abstract logout(): Promise<void>
protected mapResponse(raw: any): UsageData
```

**Key Patterns**:
- Standardizes usage data format across providers
- Implements common response mapping logic
- Forces all providers to implement auth/logout

#### ProviderManager (`src/main/providers/manager.ts`)
**Purpose**: Orchestrate all providers, manage refresh cycle

**Responsibilities**:
- Load providers from config
- Manage auto-refresh interval
- Coalesce provider requests
- Cache results with timestamps
- Handle errors gracefully

**Key Methods**:
- `getAll()` - Return all provider statuses
- `refresh(name)` - Update single provider
- `refreshAll()` - Update all providers in parallel
- `authenticate(name)` - Trigger auth flow

#### Provider Implementations

| Provider | File | Auth | Lines |
|----------|------|------|-------|
| Claude | claude.ts | OAuth (Keychain) | ~150 |
| Cursor | cursor.ts | Cookies + API Key | ~180 |
| Copilot | copilot.ts | GitHub Device Flow | ~140 |
| Gemini | gemini.ts | API Key | ~100 |
| Codex | codex.ts | API Key (OpenAI) | ~110 |

**Common Pattern**:
1. Check auth method from settings
2. Fetch/read credentials
3. Make API call or read local data
4. Parse response to UsageData
5. Return null on error

---

### 3. Renderer Process

#### App.tsx (Settings Window)
**Purpose**: Full settings UI, provider management, credential input

**Components**:
- Header with version info
- Provider list (enable/disable toggles)
- Auth method selector per provider
- API key input modals
- App settings section (theme, refresh interval, start on login)
- Footer with last update time

**Key Hooks**:
- `useState` - Providers, settings, modals
- `useEffect` - Load settings on mount
- `useCallback` - IPC invocation handlers

**IPC Calls**:
- `get-providers`, `get-settings` - Load data
- `save-settings` - Persist changes
- `refresh-provider` - Manual refresh
- `set-provider-api-key` - Store credential

#### popup.tsx (Quick Widget)
**Purpose**: Lightweight quick-view of usage across providers

**Components**:
- Tabs for each provider
- Progress bars (session + weekly)
- Cost display (if applicable)
- Quick action buttons
- Footer with reset time

**Key Features**:
- Lightweight rendering (tab switching, not full re-render)
- Auto-updates every 5 minutes
- Click outside to close
- Copy API key button

#### Styling

**styles.css** (Settings)
- Dark-first approach (dark mode default)
- Light mode via `@media (prefers-color-scheme: light)`
- Accent: #0078D4 (Microsoft Blue)
- Success: #34C759, Warning: #FF9500, Danger: #FF3B30
- Component patterns: buttons, toggles, cards, forms

**popup.css** (Widget)
- Light-first approach
- Dark mode via `@media (prefers-color-scheme: dark)`
- Accent: #4F46E5 (Indigo)
- Success: #22C55E, Warning: #F59E0B, Danger: #EF4444
- Tab navigation with usage indicators
- Gradient progress bars

---

### 4. Utilities

#### TrayIconGenerator (`src/main/utils/tray-icon.ts`)
**Purpose**: Generate dynamic system tray PNG icons

**Features**:
- Canvas-based PNG rendering
- Two progress bars per provider
- Color-coded status (green → yellow → red)
- Provider name on icon
- Real-time updates

**Implementation**:
- Uses `canvas` library (native module)
- Creates 22x22px PNG (macOS/Linux) or 32x32px (Windows)
- Called on provider refresh
- Returned as Buffer to `tray.setImage()`

#### CookieReader (`src/main/utils/cookies.ts`)
**Purpose**: Extract session cookies from Chrome/Firefox

**Supported Browsers**:
- Chrome (macOS: ~/Library/Application Support/Google/Chrome)
- Firefox (macOS: ~/Library/Application Support/Firefox)
- Windows equivalents in APPDATA

**Process**:
1. Find browser data directory
2. Read SQLite database
3. Decrypt cookie value (AES-256 on macOS/Windows)
4. Return matching cookies
5. Handle missing/protected data gracefully

---

### 5. Type Definitions (`src/shared/types/index.ts`)

**Core Interfaces**:

```typescript
// Provider data
type ProviderName = 'claude' | 'cursor' | 'copilot' | 'gemini' | 'codex' | 'windsurf' | 'kiro' | 'zai'
interface UsageData { sessionUsed, sessionLimit, weeklyUsed, weeklyLimit, ... }
interface ProviderStatus { name, displayName, enabled, authenticated, usage, error }

// App configuration
interface AppSettings { providers: Record<ProviderName, ProviderSettings>, refreshInterval, showInDock, startAtLogin, theme }
interface ProviderSettings { enabled, authMethod, credentials, apiKey }

// IPC channels (16 total)
interface IPCChannels { 'get-providers', 'refresh-provider', 'save-settings', ... }

// Default settings (all providers disabled by default, except Claude/Cursor/Gemini/Codex enabled)
export const defaultSettings: AppSettings
```

**Key Design Decisions**:
- Union type for provider names (type safety)
- Flat UsageData structure (easy serialization)
- Optional fields for provider-specific data
- Consistent camelCase naming

---

## Data Flow

### Startup Sequence
```
1. Electron main process starts
2. LumexApp singleton created
3. app.whenReady() - wait for Electron to be ready
4. createTray() - set up system tray
5. setupIPC() - register 16 IPC handlers
6. startAutoRefresh() - set 5-minute interval
7. refreshAllProviders() - fetch initial data
8. updateTrayIcon() - render PNG with usage colors
```

### User Opens Popup
```
1. User clicks tray icon
2. togglePopup(bounds) called
3. PopupWindow created (360x600)
4. Positioned near tray
5. popup.tsx rendered
6. useEffect → ipcRenderer.invoke('get-providers')
7. Main process returns cached provider data
8. React renders tabs with usage bars
9. User sees current status
```

### Auto-Refresh Cycle (Every 5 minutes)
```
1. startAutoRefresh() sets NodeJS.Timeout
2. ProviderManager.refreshAll() called
3. Each provider:
   a. Check auth method
   b. Fetch/read credentials
   c. Make API call or read local data
   d. Parse to UsageData
   e. Return ProviderStatus
4. Update tray icon with new colors
5. If popup open, send via IPC
6. React re-renders with new data
```

### Save Settings
```
1. User in Settings changes theme
2. ipcRenderer.invoke('save-settings', newSettings)
3. IPC handler validates settings
4. electron-store.set() persists to disk
5. Return success to renderer
6. React updates local state
7. CSS reacts to theme change via :root variables
```

---

## Build & Distribution

### Development
```bash
npm run dev              # TypeScript watch + Vite HMR
npm run dev:electron    # Full dev with Electron window
npm run start           # Run pre-built app
```

### Production Build
```bash
npm run build           # Compile main + renderer
npm run package         # Create platform-specific installers
npm run package:mac     # macOS DMG + ZIP
npm run package:win     # Windows NSIS + portable
npm run package:linux   # Linux AppImage + DEB
```

### electron-builder Config
- App ID: `com.lumex.app`
- Product name: `Lumex`
- Files: `dist/**/*`, `assets/**/*`
- Mac: DMG + ZIP
- Windows: NSIS installer + portable
- Linux: AppImage + DEB
- Output: `release/` directory

---

## Dependencies

### Runtime
- `electron@28.1.0` - App framework
- `react@18.2.0`, `react-dom@18.2.0` - UI
- `electron-store@8.1.0` - Settings storage
- `better-sqlite3@9.2.2` - Local database (future use)

### Dev
- `typescript@5.3.3` - Type checking
- `vite@5.0.10` - React bundler
- `electron-builder@24.9.1` - Cross-platform packaging
- `canvas@3.2.1` - Icon rendering
- `concurrently@8.2.2` - Run multiple processes

### Native Rebuild
- `@electron/rebuild@4.0.2` - Rebuild better-sqlite3 for Electron

---

## Code Metrics

| Metric | Value |
|--------|-------|
| Total Lines (src/) | ~2,500 |
| Main process | ~390 |
| Providers | ~680 |
| React components | ~800 |
| Styles | ~960 |
| Utilities | ~250 |
| Types | ~150 |
| **Build size (packaged)** | ~150MB |
| **Memory usage (idle)** | ~80MB |
| **Startup time** | ~1.5s |

---

## Key Design Patterns

### 1. Singleton Pattern
- LumexApp ensures only one instance
- Uses `app.requestSingleInstanceLock()`

### 2. Abstract Base Class
- BaseProvider defines interface for all providers
- Forces consistent authentication and usage fetch

### 3. Provider Plugin Architecture
- ProviderManager discovers/loads providers
- Easy to add new providers without main code changes
- Each provider is self-contained

### 4. IPC Facade
- 16 typed channels in shared/types
- Preload script validates/filters messages
- Context isolation prevents direct Node access

### 5. CSS Variables for Theming
- `:root` defines all colors/sizes
- `@media (prefers-color-scheme)` auto switches
- No hardcoded colors in component CSS

### 6. React Hooks
- useState for local state
- useEffect for side effects
- useCallback for memoized callbacks

---

## Security Considerations

### Credential Handling
- OAuth tokens → System Keychain (macOS/Linux) or Credential Manager (Windows)
- API keys → electron-store with encryption option
- Cookies → Read-only from browser DB, never stored
- Never logged or exposed in errors

### Process Isolation
- Renderer: No node integration, no file system access
- Main: Only Node context, controlled by Electron
- IPC: Preload script whitelists allowed channels
- Context isolation: Enabled

### Data Privacy
- All processing local (no cloud transmission)
- No analytics or telemetry
- Settings stored only locally
- Credentials never sent to third parties (except to their own APIs)

---

## Testing Coverage

**Current State**: No formal tests yet

**Recommended Coverage**:
- Unit tests for providers (~80% coverage)
- Integration tests for IPC communication
- E2E tests for full user flows
- Performance tests for startup/memory

---

## Future Improvements

### Phase 2 (Q1 2026)
- [ ] Windsurf, Kiro, Zai provider implementations
- [ ] Unit and E2E test suite
- [ ] Error recovery and retry logic
- [ ] Usage history with charts

### Phase 3 (Q2 2026)
- [ ] Notification system (usage alerts)
- [ ] Custom theme editor
- [ ] Provider setup wizard

### Phase 4 (Q3+ 2026)
- [ ] Web dashboard (local server)
- [ ] CLI tool integration
- [ ] Mobile companion app

---

## Running the Project

### Prerequisites
- Node.js 18+
- npm or yarn
- macOS 10.10+, Windows 7+, or Linux (Debian/Ubuntu)

### First Time
```bash
git clone <repo>
cd lumex
npm install
npm run rebuild      # Build native modules
npm run dev:electron # Start development server
```

### Daily Development
```bash
npm run dev:electron # Runs main + renderer watchers + Electron window
# Make code changes → Electron reloads automatically
```

### Building for Distribution
```bash
npm run package:mac   # Build macOS installer
npm run package:win   # Build Windows installer
npm run package:linux # Build Linux installer
# Check release/ directory for installers
```

---

## Contributing Guidelines

1. **Before coding**: Check [code-standards.md](./code-standards.md) for patterns
2. **New providers**: Extend BaseProvider, follow pattern in claude.ts
3. **UI changes**: Update both popup.tsx and styles.css or App.tsx and styles.css
4. **Types**: Add interfaces to src/shared/types/index.ts first
5. **Testing**: Add unit tests in `tests/` directory (create if needed)
6. **Commits**: Use conventional commits (feat:, fix:, docs:, etc.)

---

## Quick Reference

**Modify provider behavior** → `src/main/providers/{name}.ts`
**Change UI layout** → `src/renderer/App.tsx` or `popup.tsx`
**Add color/spacing tokens** → `:root` in `styles.css` or `popup.css`
**Add IPC channel** → `src/shared/types/index.ts` + `src/main/index.ts` (handler)
**Change build output** → `package.json` build config or `electron-builder.yml`

---

## Support and Documentation

- [System Architecture](./system-architecture.md) - Detailed process flows
- [Design Guidelines](./design-guidelines.md) - UI/UX patterns
- [Code Standards](./code-standards.md) - Development conventions
- [Project PDR](./project-overview-pdr.md) - Requirements and scope
