# CodexBar Electron - React Renderer & Shared Types Scout Report

**Date**: 2026-01-27 | **Time**: 22:30  
**Project**: Lumex/CodexBar Electron App  
**Scope**: React renderer components + TypeScript shared types  

---

## Executive Summary

CodexBar is a dual-window Electron app for monitoring AI provider usage (Claude, Cursor, Copilot, Gemini, etc.). Two React frontends communicate with a main process via IPC: a full-featured **Settings App** and a lightweight **Popup Widget**. Both share TypeScript types and use a modern design system with dark/light theme support.

---

## 1. UI Architecture & Component Structure

### Application Windows

#### **Settings Window (App.tsx)**
- **Type**: Full settings/dashboard interface
- **Purpose**: Comprehensive provider management, authentication, and configuration
- **Entry point**: `main.tsx` → renders `App` component into `#root` container
- **Styling**: System-aware dark/light mode via CSS variables

#### **Popup Window (popup.tsx)**
- **Type**: Quick-access widget (360px width, 600px max-height)
- **Purpose**: At-a-glance usage monitoring with tab navigation
- **Entry point**: Direct React mounting to `#popup-root` container
- **Direct markup**: Standalone entry point, not imported elsewhere

### Shared Design Patterns

**Component hierarchy**:
```
Settings App                          Popup Widget
├── Header (title + refresh)          ├── Header (title + close)
├── Providers Section                 ├── Tabs (one per provider)
│   ├── Provider items                ├── Provider Content
│   │   ├── Info (icon, name, status) │   ├── Not-connected state
│   │   └── Actions (toggle, buttons) │   └── Usage display
├── Settings Section                  └── Footer (links)
│   ├── Refresh interval select
│   ├── Theme select
│   └── Start at login toggle
├── Footer (refresh time, quit)
└── API Key Modal
    ├── Header
    ├── Password input + link
    └── Cancel/Save buttons
```

---

## 2. Settings App (App.tsx) - Detailed Analysis

### State Management (React hooks)

```typescript
const [providers, setProviders] = useState<ProviderStatus[]>([])
const [settings, setSettings] = useState<AppSettings>(defaultSettings)
const [loading, setLoading] = useState(true)
const [lastRefresh, setLastRefresh] = useState<Date | null>(null)
const [showApiKeyModal, setShowApiKeyModal] = useState(false)
const [apiKeyModalProvider, setApiKeyModalProvider] = useState<ProviderName>('cursor')
const [apiKeyInput, setApiKeyInput] = useState('')
```

### Initialization (useEffect)

1. **On mount**:
   - Calls `loadData()` to fetch providers + settings
   - Sets up IPC listener: `window.api.onProviderUpdate()`
   - Cleans up listener on unmount

2. **Data loading**:
   ```typescript
   Promise.all([
     window.api.getProviders(),
     window.api.getSettings()
   ])
   ```

### Core Features

#### **Provider Management**
- **Display**: List of provider items with icon, name, status badge
- **Toggle**: Enable/disable providers via toggle switch
- **Status indicators**:
  - `authenticated` → green "Connected" + usage percentages
  - `error` → red error message
  - `not authenticated` → gray "Not connected"

#### **Authentication Workflows**
- **OAuth providers** (Claude, Copilot, etc.):
  - Click "Connect" → calls `window.api.authenticateProvider()`
  - Triggers OAuth flow in main process
  
- **API Key providers** (Cursor, Codex/OpenAI, Gemini):
  - Click "Connect" or "Edit Key" → opens modal
  - Modal shows provider-specific setup link
  - Password input (type="password" for security)
  - On save: `window.api.setProviderApiKey(name, key)` → triggers refresh

- **Claude account switching**:
  - "Switch" button appears only for authenticated Claude
  - Calls `window.api.switchClaudeAccount()`

#### **Usage Display**
- **Vertical bars** showing session & weekly usage
- **Color coding**: 
  - `< 75%` → default (no class)
  - `75-90%` → `.warning` (orange)
  - `≥ 90%` → `.danger` (red)
- **Text**: `${percent}% session / ${percent}% weekly`

#### **Settings Configuration**
1. **Refresh interval**: Dropdown (60s, 5m, 10m, 30m)
2. **Theme**: System/Light/Dark selector
3. **Start at login**: Toggle switch

#### **Footer Actions**
- Last updated time (formatted: "Just now", "X min ago", or time)
- Quit button

### Key Handlers

```typescript
toggleProvider(name)           // Enable/disable provider
handleRefresh()                // Refresh all providers
handleAuthenticate(name)       // Route to OAuth or API key modal
handleSaveApiKey()            // Save API key + refresh
handleSwitchClaudeAccount()   // Switch Claude account
updateSetting<K>()            // Generic settings updater
```

### UI Patterns

- **Loading state**: Spinner overlay with centered animation
- **Modal**: Overlay + centered 400px modal for API key entry
- **Error handling**: Status text displays error messages from main process

---

## 3. Popup Window (popup.tsx) - Detailed Analysis

### State Management

```typescript
const [providers, setProviders] = useState<ProviderStatus[]>([])
const [activeTab, setActiveTab] = useState<ProviderName>('claude')
const [loading, setLoading] = useState(true)
const [showApiKeyModal, setShowApiKeyModal] = useState(false)
const [apiKeyModalProvider, setApiKeyModalProvider] = useState<ProviderName>('cursor')
```

### Tab-Based Navigation

- **Tabs**: One per enabled provider
- **Tab content**: Icon + label + usage indicator (horizontal bar)
- **Active tab**: Highlighted with primary color (#4F46E5)
- **Default**: Sets to first enabled provider on load

### Usage Display

#### **Not Connected State**
```
🔒
Not Connected
Connect to [Provider] to see your usage
[Connect button]
```

#### **Connected State - Usage Sections**

Three main sections (session, weekly, sonnet):

```
Provider Name                Max
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Session
[████████░░] 80% used
         Resets in 2h 15m

Weekly
[██████░░░░] 60% used
      Resets in 4d 12h

Sonnet (Claude only)
[███░░░░░░░] 30% used
      Resets in 1d 8h
```

**Features**:
- Progress bars with color coding (green → yellow → orange → red)
- Reset time calculations (formatted as "Xd Yh" or "Xh Ym")
- Percentage displays

#### **Extended Usage Data**

**Extra Usage Section** (if available):
```
Extra usage
[██████████] 100% used
This month: $50.00 / $100.00
```

**Cost Section** (if available):
```
Cost ›
Today:           $2.50 · 150K tokens
Last 30 days:   $45.30 · 2.2M tokens
```

### Provider Configuration

```typescript
const providerConfig: Record<ProviderName, { icon, label, color }> = {
  codex: { icon: '⚡', label: 'Codex', color: '#10b981' },
  claude: { icon: '✳️', label: 'Claude', color: '#8b5cf6' },
  cursor: { icon: '▶', label: 'Cursor', color: '#3b82f6' },
  gemini: { icon: '✦', label: 'Gemini', color: '#f59e0b' },
  copilot: { icon: '◉', label: 'Copilot', color: '#6366f1' },
  windsurf: { icon: '🏄', label: 'Windsurf', color: '#06b6d4' },
  kiro: { icon: 'K', label: 'Kiro', color: '#ec4899' },
  zai: { icon: 'Z', label: 'z.ai', color: '#8b5cf6' },
}
```

### API Key Modal (Child Component)

**Props**:
```typescript
interface ApiKeyModal {
  providerName: ProviderName
  onClose: () => void
  onSave: (apiKey: string) => void
}
```

**State**: Local apiKey + loading state  
**Features**:
- Password input field
- Loading indicator during save
- Disabled save button while loading or empty input
- Links to provider-specific settings pages

### Footer Links

- Settings...
- About Lumex
- Quit

---

## 4. Design System & Styling

### Color Palette

#### Dark Mode (default)
```css
--bg-primary: #1e1e1e
--bg-secondary: #252526
--bg-tertiary: #2d2d30
--text-primary: #cccccc
--text-secondary: #9d9d9d
--accent: #0078d4 (Windows blue)
--accent-hover: #1084d8
--success: #34c759 (iOS green)
--warning: #ff9500 (iOS orange)
--danger: #ff3b30 (iOS red)
--border: #3c3c3c
```

#### Light Mode
```css
--bg-primary: #ffffff
--bg-secondary: #f3f3f3
--bg-tertiary: #e8e8e8
--text-primary: #1e1e1e
--text-secondary: #6e6e6e
--border: #d4d4d4
```

#### Popup Color Scheme (Modern)
```css
--bg-primary: rgba(255, 255, 255, 0.95)  // Light with transparency
--bg-tab-active: #4F46E5                 // Indigo
--accent: #4F46E5                        // Indigo
--success: #22c55e                       // Emerald
--warning: #f59e0b                       // Amber
--danger: #ef4444                        // Red
```

### Typography

- **Font stack**: `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif`
- **Base size**: 13px
- **Antialiasing**: `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale`
- **User select**: None (app-wide)

**Size hierarchy**:
- `h1/header`: 18px, weight 600
- `h2/section-title`: 11px, weight 600, uppercase, letter-spacing
- `h3/provider-name`: 14-16px, weight 500-600
- `labels`: 13-14px, weight 500
- `secondary text**: 11-12px, color --text-secondary

### Spacing System

**Gap/Padding values**:
- Micro: 2px (element gaps)
- Small: 4px, 6px (button padding)
- Medium: 8px, 12px (section gaps, padding)
- Large: 16px, 20px (container padding, borders)
- XL: 24px (section margins)

### Component Patterns

#### **Toggle Switch**
```css
width: 44px; height: 24px
border-radius: 12px
::after pseudo-element (white circle, transforms on active)
transition: 0.2s
```

#### **Usage Bars**
```css
width: 6px; height: 24px
fills from bottom up (height %)
color changes: success → warning → danger
```

#### **Progress Bars** (Popup)
```css
height: 6px
linear-gradient fills (green → yellow → orange → red)
transition: 0.3s ease
```

#### **Buttons**
```
Primary:   accent bg, white text, 8px vertical, 16px horizontal
Secondary: tertiary bg, primary text
Small:     4px vertical, 8px horizontal, 11px font
Disabled:  50% opacity, not-allowed cursor
```

#### **Modal**
```css
position: fixed (0, 0, 0, 0)
background: rgba(0, 0, 0, 0.5)
modal element: 400px width (settings), 320px (popup)
max-width: 90% (responsive)
border-radius: 12px
z-index: 1000
```

#### **Input (API Key)**
```css
width: 100%
padding: 10px 12px
font-family: monospace
border: 1px solid var(--border)
on focus: border-color changes to accent
```

---

## 5. Type Definitions (src/shared/types/index.ts)

### Provider Types

```typescript
type ProviderName = 'claude' | 'cursor' | 'copilot' | 'gemini' | 'codex' | 'windsurf' | 'kiro' | 'zai'
```

### Core Interfaces

#### **UsageData**
```typescript
interface UsageData {
  sessionUsed: number              // 0-100 %
  sessionLimit: number             // Total
  sessionResetTime?: Date
  weeklyUsed: number               // 0-100 %
  weeklyLimit: number              // Total
  weeklyResetTime?: Date
  sonnetUsed?: number              // Claude-specific
  sonnetResetTime?: Date
  creditsUsed?: number             // Credit-based providers
  creditsTotal?: number
  lastUpdated: Date
}
```

#### **ProviderStatus**
```typescript
interface ProviderStatus {
  name: ProviderName
  displayName: string              // e.g., "Claude AI"
  enabled: boolean
  authenticated: boolean
  usage?: UsageData
  error?: string                   // Error message if any
  hasIncident?: boolean            // Service incident flag
  incidentMessage?: string
}
```

#### **AppSettings**
```typescript
interface AppSettings {
  providers: Record<ProviderName, ProviderSettings>
  refreshInterval: number          // seconds
  showInDock: boolean
  startAtLogin: boolean
  theme: 'system' | 'light' | 'dark'
}

interface ProviderSettings {
  enabled: boolean
  authMethod?: 'oauth' | 'cookie' | 'cli' | 'token' | 'apiKey'
  credentials?: Record<string, string>
  apiKey?: string                  // API key storage
}
```

#### **Default Settings**
```typescript
const defaultSettings: AppSettings = {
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
  refreshInterval: 300,            // 5 minutes
  showInDock: false,
  startAtLogin: false,
  theme: 'system',
}
```

### IPC Channel Types

```typescript
interface IPCChannels {
  'get-providers': () => ProviderStatus[]
  'get-settings': () => AppSettings
  'save-settings': (settings: AppSettings) => void
  'refresh-provider': (name: ProviderName) => ProviderStatus
  'refresh-all': () => ProviderStatus[]
  'authenticate-provider': (name: ProviderName) => boolean
  'open-settings': () => void
  'quit-app': () => void
  'set-provider-api-key': (name: ProviderName, apiKey: string) => boolean
  'get-provider-api-key': (name: ProviderName) => string | null
  'switch-claude-account': () => boolean
  'set-cursor-api-key': (apiKey: string) => boolean          // Deprecated
  'get-cursor-api-key': () => string | null                 // Deprecated
}
```

---

## 6. IPC Integration & Communication

### Renderer → Main Process

**All calls via `window.api` object**:

#### Data Fetching
```typescript
window.api.getProviders()         // ProviderStatus[]
window.api.getSettings()          // AppSettings
```

#### Provider Operations
```typescript
window.api.refreshAll()            // ProviderStatus[]
window.api.refreshProvider(name)  // ProviderStatus
window.api.authenticateProvider(name)  // boolean
```

#### Authentication
```typescript
window.api.setProviderApiKey(name, apiKey)  // boolean
window.api.switchClaudeAccount()   // boolean (Claude only)
```

#### App Control
```typescript
window.api.openSettings()         // Opens settings window
window.api.quitApp()              // Closes app
```

#### Settings
```typescript
window.api.saveSettings(settings)  // void (persists to storage)
```

### Main Process → Renderer

**Event listener**:
```typescript
window.api.onProviderUpdate((newProviders) => {
  setProviders(newProviders)
  setLastRefresh(new Date())
})
```
- Fires when provider status changes (auth, usage update, etc.)
- Both App and Popup components listen to this

---

## 7. Shared UI Constants

### Provider Icons (App.tsx)
```typescript
const providerIcons: Record<ProviderName, string> = {
  claude: 'C',
  cursor: '▶',
  copilot: '◉',
  gemini: 'G',
  codex: 'O',
  windsurf: 'W',
  kiro: 'K',
  zai: 'Z',
}
```

### API Key Providers
```typescript
const apiKeyProviders: ProviderName[] = ['cursor', 'codex', 'gemini']
```

**Note**: These providers require manual API key entry; others use OAuth or cookies.

### API Key Provider Configuration
```typescript
const apiKeyProviderConfig: Record<string, { title, url, placeholder }> = {
  cursor: {
    title: 'Cursor API Key',
    url: 'https://cursor.com/settings',
    placeholder: 'sk-...',
  },
  codex: {
    title: 'OpenAI API Key',
    url: 'https://platform.openai.com/api-keys',
    placeholder: 'sk-...',
  },
  gemini: {
    title: 'Gemini API Key',
    url: 'https://aistudio.google.com/app/apikey',
    placeholder: 'AIza...',
  },
}
```

---

## 8. Key Code Patterns & Best Practices

### State Updates
- **Immutable**: Always create new objects with spread operator
- **Batch operations**: `Promise.all()` for parallel IPC calls
- **Error handling**: Try/catch in async operations, errors logged to console

### Event Handling
- **API key input**: Password type for security
- **Modal**: Event propagation stopped (`e.stopPropagation()`)
- **Cleanup**: useEffect cleanup function for IPC listeners

### Rendering
- **Conditional rendering**: Ternary operators for auth states
- **Lists**: `.map()` with provider name as key
- **Loading states**: Separate JSX branch for spinner

### Color/Status Logic
```typescript
function getUsageBarClass(percent: number) {
  if (percent >= 90) return 'danger'
  if (percent >= 75) return 'warning'
  return ''
}

function getProgressColor(percent: number) {
  if (percent >= 90) return 'red'
  if (percent >= 75) return 'orange'
  if (percent >= 50) return 'yellow'
  return 'green'
}
```

### Time Formatting
```typescript
function formatLastRefresh(): string {
  const diff = Math.floor((now - lastRefresh) / 1000)
  if (diff < 60) return 'Just now'
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`
  return lastRefresh.toLocaleTimeString()
}

function formatResetTime(date?: Date): string {
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const minutes = Math.floor((diff % ...) / (1000 * 60))
  if (hours >= 24) return `${days}d ${hours % 24}h`
  return `${hours}h ${minutes}m`
}
```

### Token Formatting (Popup only)
```typescript
function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000_000) return `${(tokens / 1_000_000_000).toFixed(1)}B tokens`
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(0)}M tokens`
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(0)}K tokens`
  return `${tokens} tokens`
}
```

---

## 9. File-by-File Summary

| File | Lines | Purpose | Key Components |
|------|-------|---------|-----------------|
| `App.tsx` | 373 | Settings window interface | Provider list, settings UI, modals |
| `popup.tsx` | 438 | Quick access widget | Tab nav, usage display, ApiKeyModal component |
| `styles.css` | 404 | Settings theme & layout | Dark/light mode, grid, forms, modals |
| `popup.css` | 551 | Popup theme & layout | Tabs, progress bars, costs section, modal |
| `main.tsx` | 14 | Settings entry point | React root render |
| `index.ts` (types) | 85 | TypeScript definitions | Interfaces, IPC channels, defaults |

---

## 10. Integration Summary

### How They Work Together

```
┌─ Main Process (main.ts)
│
├─ Window 1: Settings
│  └─ Renders: main.tsx → App.tsx + styles.css
│     IPC calls to main process
│     Listens: window.api.onProviderUpdate()
│
├─ Window 2: Popup
│  └─ Renders: popup.tsx + popup.css (direct to #popup-root)
│     IPC calls to main process
│     Listens: window.api.onProviderUpdate()
│
└─ Shared
   ├─ Types: src/shared/types/index.ts (ProviderStatus, UsageData, etc.)
   ├─ IPC channels: Defined in types, implemented in main process
   └─ Constants: Provider icons, API key configs
```

### Data Flow

1. **On app launch**:
   - Settings + Popup windows load
   - Call `window.api.getProviders()` + `window.api.getSettings()`
   - Set initial state

2. **User interactions**:
   - Toggle provider → `toggleProvider()` → `saveSettings()` → `refreshAll()`
   - Authenticate → `authenticateProvider()` → refresh providers
   - Enter API key → `setProviderApiKey()` → `refreshAll()`

3. **Background updates**:
   - Main process refreshes usage on interval
   - Broadcasts `onProviderUpdate` event to all renderers
   - Both windows update state reactively

---

## Unresolved Questions

- Are there e2e tests for IPC communication? Check `/tests` or `/specs`
- How does the main process implement `window.api` preload? Check `preload.ts`
- What's the actual implementation of provider integrations? Check `/src/main`
- Are there performance optimizations for large provider lists? (Currently no virtualization visible)

