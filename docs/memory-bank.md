# Memory Bank

## Project Identity
- **Name**: Lumex (CodexBar Electron)
- **Purpose**: Cross-platform system tray app to monitor AI coding assistant usage limits
- **Stack**: Electron 28 + React 18 + TypeScript + Vite + better-sqlite3
- **Status**: Alpha/Development

## Architecture Overview
- **Pattern**: Electron main + React renderer with IPC bridge
- **Key Components**:
  - `src/main/` - Electron main process (390 lines), tray, windows, providers
  - `src/renderer/` - React UI (settings + popup widget)
  - `src/shared/types/` - TypeScript interfaces for all data structures
  - `src/main/providers/` - Provider implementations (Claude, Cursor, Copilot, Gemini, Codex)

## Supported Providers
| Provider | Auth | Status |
|----------|------|--------|
| Claude | OAuth (Keychain) | ✅ Full |
| Cursor | Cookies + API Key | ✅ Full |
| Copilot | GitHub Device Flow | ✅ Full |
| Gemini | API Key | ✅ Full |
| Codex | API Key | ✅ Full |
| Windsurf | Cookies | 🔄 Planned |
| Kiro | CLI | 🔄 Planned |
| Zai | Token | 🔄 Planned |

## Design System
### Colors
```css
/* Settings Window (Dark) */
--bg-primary: #1e1e1e;
--accent: #0078d4;
--success: #34c759;
--warning: #ff9500;
--danger: #ff3b30;

/* Popup Widget (Light) */
--accent: #4F46E5;
--success: #22c55e;
--warning: #f59e0b;
--danger: #ef4444;
```

### Typography
- Display/Body: System font stack (`-apple-system, BlinkMacSystemFont, Segoe UI`)
- Base size: 13px
- Weights: 500, 600

### Spacing
- Scale: 4px, 8px, 12px, 16px, 20px, 24px

## Key Decisions
- **Date**: 2026-01 - Dual-window UI (popup + settings) for quick access + full configuration
- **Date**: 2026-01 - Cookie-based auth for Claude/Cursor, OAuth for Copilot, API keys for cloud providers
- **Date**: 2026-01 - Context isolation enabled, nodeIntegration disabled (security)
- **Date**: 2026-01 - All data processed locally, no cloud transmission

## Development Scripts
```bash
npm run dev          # Watch TypeScript + Vite
npm run dev:electron # Full dev environment with Electron
npm run build        # Build main + renderer
npm run package      # Build + create installers
npm run rebuild      # Rebuild native modules (better-sqlite3)
```

## Current Focus
- [ ] Complete provider implementations (Windsurf, Kiro, Zai)
- [ ] Add Codex CLI integration
- [ ] Improve error handling and user feedback
- [ ] Performance optimization for large datasets
- [ ] Testing suite (unit + E2E)
