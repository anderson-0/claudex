# Lumex (CodexBar Electron)

A cross-platform system tray application to monitor AI coding assistant usage limits in real-time. Built with Electron + React + TypeScript.

## Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn

### Setup & Run
```bash
npm install              # Install dependencies
npm run rebuild         # Build native modules (better-sqlite3)
npm run dev:electron    # Start development environment
```

## Features

- **System Tray Integration** - Quick access via menu bar icon
- **Dual UI** - Lightweight popup widget + full settings window
- **Multi-Provider Support** - Claude, Cursor, Copilot, Gemini, Codex (5 providers, 3 more planned)
- **Real-Time Monitoring** - Auto-refresh every 5 minutes
- **Cross-Platform** - Works on macOS, Windows, and Linux
- **Privacy-First** - All data processed locally, zero cloud transmission
- **Dark/Light Themes** - Native OS theme detection

## Supported Providers

| Provider | Auth | Status | Session | Weekly | Monthly |
|----------|------|--------|---------|--------|---------|
| Claude | OAuth | ✅ | ✓ | ✓ | ✓ |
| Cursor | Cookies + API Key | ✅ | ✓ | ✓ | - |
| Copilot | GitHub OAuth | ✅ | ✓ | ✓ | - |
| Gemini | API Key | ✅ | ✓ | - | - |
| Codex | API Key | ✅ | ✓ | - | - |
| Windsurf | Cookies | 🔄 Planned | - | - | - |
| Kiro | CLI | 🔄 Planned | - | - | - |
| Zai | Token | 🔄 Planned | - | - | - |

## Development

### Build Commands
```bash
npm run dev              # Watch TypeScript + Vite (HMR)
npm run dev:electron    # Full dev environment with Electron
npm run build           # Compile main + renderer
npm run start           # Run pre-built app
npm run package         # Create installers (all platforms)
npm run package:mac     # macOS DMG + ZIP
npm run package:win     # Windows NSIS + portable
npm run package:linux   # Linux AppImage + DEB
npm run rebuild         # Rebuild native modules
```

## Architecture

**Dual Process Architecture**:
- **Main Process**: Window management, tray, IPC, provider orchestration
- **Renderer Process**: React UI (Popup widget + Settings window)

**Provider System**:
- Abstract `BaseProvider` class with plugin pattern
- Each provider handles its auth method (OAuth, cookies, API keys, CLI)
- Standardized `UsageData` format across all providers
- ProviderManager handles refresh cycles and caching

**Tech Stack**:
- Electron 28.1 - Cross-platform desktop app
- React 18.2 + TypeScript - UI development
- Vite 5.0 - Fast bundler with HMR
- electron-store - Persistent settings
- better-sqlite3 - Local database (prepared for usage history)

## File Structure

```
src/
├── main/
│   ├── index.ts              # LumexApp singleton, tray, windows
│   ├── preload.ts            # IPC bridge (secure context isolation)
│   ├── providers/            # Plugin architecture
│   │   ├── base.ts           # Abstract BaseProvider
│   │   ├── manager.ts        # Orchestration & refresh cycles
│   │   ├── claude.ts, cursor.ts, copilot.ts, gemini.ts, codex.ts
│   │   └── index.ts          # Export all providers
│   └── utils/
│       ├── cookies.ts        # Browser cookie extraction
│       └── tray-icon.ts      # Dynamic PNG icon generation
├── renderer/
│   ├── App.tsx               # Settings window (373 lines)
│   ├── popup.tsx             # Popup widget (438 lines)
│   ├── styles.css            # Settings styles (dark/light)
│   └── popup.css             # Popup styles (light/dark)
└── shared/types/
    ├── index.ts              # All TypeScript interfaces
    └── index.d.ts            # Ambient types
```

## Documentation

- **[Project Overview & PDR](./docs/project-overview-pdr.md)** - Requirements, scope, success criteria
- **[Codebase Summary](./docs/codebase-summary.md)** - Architecture, modules, data flows
- **[Code Standards](./docs/code-standards.md)** - TypeScript, React, Electron conventions
- **[System Architecture](./docs/system-architecture.md)** - Process flows, component interaction, security
- **[Design Guidelines](./docs/design-guidelines.md)** - Colors, typography, components, theme support
- **[Project Roadmap](./docs/project-roadmap.md)** - Planned features, timeline, success metrics
- **[Memory Bank](./docs/memory-bank.md)** - Quick reference for Claude Code

## User Interface

### Popup Widget (360px × 600px)
- Tabbed interface for each provider
- Progress bars for session/weekly usage
- Cost display (credit-based providers)
- Quick action buttons (refresh, authenticate)
- Auto-updates every 5 minutes

### Settings Window (500px × 700px)
- Provider enable/disable toggles
- Auth method configuration
- Credential input modals
- App settings (theme, refresh interval, start on login)
- Version information

## Security

- ✅ Context isolation enabled
- ✅ nodeIntegration disabled
- ✅ Preload-mediated IPC (16 typed channels)
- ✅ Credentials stored securely (system keychain or encrypted store)
- ✅ Zero data transmission to third parties
- ✅ Single instance lock (no duplicates)

## Performance

- Startup time: ~1.5 seconds
- Memory usage: ~80MB at idle
- Provider refresh: < 5 seconds
- UI response: < 200ms

## Privacy Policy

Lumex is privacy-focused:
- All credential reading and API calls happen locally
- No analytics or telemetry
- Settings stored only in local filesystem (~/.config/Lumex/)
- Zero cloud synchronization
- Credentials never transmitted except to their own provider APIs

## Contributing

See [Code Standards](./docs/code-standards.md) for development guidelines.

## License

MIT

## Credits

Inspired by [CodexBar](https://github.com/steipete/CodexBar) by Peter Steinberger.
