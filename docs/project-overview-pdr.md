# Project Overview and Product Development Requirements (PDR)

## Executive Summary

**Lumex** is a cross-platform system tray application that monitors AI coding assistant usage limits in real-time. Users can quickly check remaining quota for multiple AI providers (Claude, Cursor, Copilot, Gemini, OpenAI, etc.) without leaving their code editor.

## Problem Statement

AI coding assistants have usage limits that vary by plan and provider. Developers need a unified, always-accessible way to monitor remaining quotas across multiple tools without context-switching. Current solutions require visiting each provider's website or console.

## Target Users

- Professional developers using multiple AI coding assistants
- Teams on limited usage plans that need quota visibility
- Developers who want to track spending across providers
- MacOS, Windows, and Linux users

## Product Vision

A lightweight, privacy-focused system tray application that:
- Updates usage data automatically every 5 minutes
- Shows real-time visual indicators (progress bars, color coding)
- Supports 8+ AI coding assistant providers
- Runs entirely locally with zero cloud transmission
- Handles multiple auth methods (OAuth, cookies, API keys)

## Scope

### In Scope
- Multi-provider support with unified data display
- Real-time usage monitoring (session, weekly, monthly limits)
- Cost tracking for credit-based providers
- Dual UI: Quick popup widget + full settings window
- Dark/light theme support
- Cross-platform (macOS, Windows, Linux)
- Single-instance app with system tray integration

### Out of Scope
- Cloud sync of settings
- Usage analytics
- Alert/notification system (v2)
- Custom webhooks
- Provider account management UI

## Technical Requirements

### Functional Requirements
- **FR1**: Display usage percentage for 8+ AI providers
- **FR2**: Support OAuth, Cookie, API Key, and CLI authentication methods
- **FR3**: Auto-refresh provider data every 5 minutes (configurable)
- **FR4**: Show session, weekly, and monthly usage limits
- **FR5**: Display cost estimates for credit-based providers
- **FR6**: Persist user settings (theme, refresh interval, enabled providers)
- **FR7**: Single instance only - prevent multiple app instances
- **FR8**: Hide from dock/taskbar (macOS/Windows option)
- **FR9**: Start on login (if enabled by user)
- **FR10**: Switch Claude account without re-authenticating

### Non-Functional Requirements
- **NFR1**: Response time < 200ms for UI interactions
- **NFR2**: Memory usage < 100MB at idle
- **NFR3**: Provider refresh should complete in < 5 seconds
- **NFR4**: All authentication happens locally (no cloud transmission)
- **NFR5**: Cookie/credential handling must be secure (system keychain)
- **NFR6**: Cross-platform binary < 150MB
- **NFR7**: Support Node.js 18+, Electron 28+

## Architecture

### Technology Stack
- **Runtime**: Electron 28.1.0
- **UI Framework**: React 18.2.0 + TypeScript 5.3
- **Bundler**: Vite 5.0 (fast HMR)
- **Database**: better-sqlite3 9.2 (local storage)
- **State Management**: electron-store (user settings)
- **Build**: electron-builder (cross-platform installers)

### High-Level Design
```
Electron Main Process
├── LumexApp (singleton)
├── Tray (system tray icon)
├── PopupWindow (quick view, 360px x 600px)
├── SettingsWindow (full configuration)
├── ProviderManager (orchestrates provider data)
├── TrayIconGenerator (dynamic PNG icon with 2 progress bars)
└── IPC Bridge (16 exposed methods to renderer)

Renderer Process (React)
├── App.tsx (settings window)
├── popup.tsx (quick widget)
├── styles.css (settings dark/light)
└── popup.css (widget light theme)

Provider Layer
├── BaseProvider (abstract)
├── ClaudeProvider (OAuth + Keychain)
├── CursorProvider (Cookies + API Key)
├── CopilotProvider (GitHub Device Flow)
├── GeminiProvider (API Key)
├── CodexProvider (OpenAI Billing API)
└── Manager (load/orchestrate)
```

### Data Flow

```
User Click Tray
    ↓
LumexApp.togglePopup()
    ↓
PopupWindow shows/hides
    ↓
Renderer requests: ipcRenderer.invoke('get-providers')
    ↓
IPC Main: ProviderManager.getAll()
    ↓
Each provider updates from API/cookies/OAuth
    ↓
Return ProviderStatus[] to renderer
    ↓
React re-renders with latest data
```

## User Interface

### Popup Widget (360px width)
- Tab navigation for each provider
- Progress bars for session/weekly usage
- Cost display (if applicable)
- Quick action buttons (authenticate, refresh)
- Reset time indicators

### Settings Window
- Provider enable/disable toggles
- Auth method selection per provider
- API key/credential input modals
- App settings (theme, refresh interval, start on login)
- Footer with version info

## Success Criteria

- [ ] All 5 core providers fully implemented (Claude, Cursor, Copilot, Gemini, Codex)
- [ ] Popup loads and updates in < 500ms
- [ ] Settings persist correctly across app restarts
- [ ] No errors in app logs for 30-day beta period
- [ ] < 5% CPU usage at idle
- [ ] Cross-platform installers build successfully
- [ ] User feedback: "Quick to access and always accurate"
- [ ] Zero third-party API calls (fully local processing)

## Roadmap

### Phase 1: Core (Current)
- ✅ Electron + React setup
- ✅ IPC bridge and provider framework
- ✅ Claude, Cursor, Copilot implementations
- ✅ Popup and settings UI
- ✅ Tray icon with dual progress bars
- ✅ Dark/light theme support
- In Progress: Full testing and bug fixes

### Phase 2: Providers (Q1 2026)
- Windsurf cookies integration
- Kiro CLI support
- Zai token authentication
- GitHub Copilot improvements

### Phase 3: Polish (Q2 2026)
- Notification system
- Custom themes
- Usage analytics (local only)
- One-click provider setup wizard

### Phase 4: Expansion (Q3+ 2026)
- Web dashboard (local web server)
- CLI tool integration
- Mobile companion app (iOS/Android)
- Team usage pooling

## Constraints

- Must work without internet connection (OAuth exception for first-time auth)
- Must not store credentials in plaintext
- Must comply with each provider's API terms
- Must not exceed rate limits on provider APIs
- Binary must remain under 150MB

## Risks and Mitigation

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Provider API changes | High | Regular API monitoring, version pinning |
| User credential exposure | Critical | System keychain, context isolation |
| High memory usage | Medium | Regular profiling, lazy loading |
| Cross-platform issues | Medium | Automated testing on all platforms |
| Rate limit blocking | Medium | Implement exponential backoff |

## Acceptance Criteria

1. App launches on macOS, Windows, Linux without errors
2. All 5 core providers authenticate and return usage data
3. Popup updates every 5 minutes as configured
4. Settings save and persist across restarts
5. No data transmitted to external servers
6. Tray icon updates with provider status colors
7. All auth flows complete within 2 minutes
8. User can disable any provider without affecting others
