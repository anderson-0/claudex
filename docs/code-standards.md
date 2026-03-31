# Code Standards and Architecture

## TypeScript Conventions

### Type Safety
- Always use strict mode: `"strict": true` in `tsconfig.json`
- Define interfaces for all data structures
- Use union types for provider names: `type ProviderName = 'claude' | 'cursor' | ...`
- Avoid `any` type; use generics when needed
- Import types: `import type { ProviderStatus } from '../shared/types'`

### Naming Conventions
- **Classes**: PascalCase (`LumexApp`, `BaseProvider`, `ProviderManager`)
- **Functions**: camelCase (`togglePopup()`, `refreshProvider()`)
- **Constants**: UPPER_SNAKE_CASE (`DEFAULT_REFRESH_INTERVAL`, `MAX_WINDOW_WIDTH`)
- **Interfaces**: PascalCase with `I` prefix if not exported (`IProvider`, `UsageData`)
- **Enums**: PascalCase (`AuthMethod`, `ProviderName`)

### Import Organization
```typescript
// 1. External libraries
import { app, BrowserWindow } from 'electron';
import React from 'react';

// 2. Local absolute imports
import { ProviderManager } from '../providers/manager';
import type { AppSettings } from '../shared/types';

// 3. Local relative imports
import { TrayIconGenerator } from './utils/tray-icon';
```

## React Patterns

### Component Structure
- Use functional components with hooks
- Keep components under 300 lines
- Split complex components into smaller sub-components
- Use TypeScript for prop types

```typescript
interface ProviderListProps {
  providers: ProviderStatus[];
  onRefresh: (name: ProviderName) => void;
}

export const ProviderList: React.FC<ProviderListProps> = ({ providers, onRefresh }) => {
  return (
    <div className="provider-list">
      {providers.map(p => (
        <ProviderItem key={p.name} provider={p} onRefresh={onRefresh} />
      ))}
    </div>
  );
};
```

### State Management
- Use `useState` for local component state
- Use `useEffect` for side effects (API calls, subscriptions)
- Pass callbacks as props (no Redux needed for this scale)
- Use `useCallback` to prevent unnecessary re-renders

### Styling
- Use CSS variables from `:root` for theming
- Prefer utility classes over inline styles
- Keep CSS organized: one file per major UI section
- Support dark/light modes via `@media (prefers-color-scheme)`

```css
/* Good: CSS variable usage */
.button {
  background: var(--accent);
  color: var(--text-primary);
}

/* Avoid: Inline styles or hardcoded colors */
.button {
  background: #0078d4;
  color: #1e1e1e;
}
```

## Electron Architecture

### Main Process Rules
- **Single instance**: Check `app.requestSingleInstanceLock()` before init
- **Window management**: Only create windows after `app.whenReady()`
- **Memory**: Destroy windows in `cleanup()` before quitting
- **IPC**: Define all channels in `src/shared/types/index.ts`
- **Data storage**: Use `electron-store` for user settings

### IPC Pattern
Define all channels in shared types, implement in main process:

```typescript
// src/shared/types/index.ts
export interface IPCChannels {
  'get-providers': () => ProviderStatus[];
  'refresh-provider': (name: ProviderName) => ProviderStatus;
}

// src/main/index.ts
ipcMain.handle('get-providers', async () => {
  return await this.providerManager.getAll();
});

// src/renderer/App.tsx
const providers = await window.electron.ipcRenderer.invoke('get-providers');
```

### Preload Script Security
- Only expose necessary IPC channels
- Use context isolation: `contextIsolation: true`
- Disable nodeIntegration: `nodeIntegration: false`
- Define `window.electron` API in preload

```typescript
// src/main/preload.ts
contextBridge.exposeInMainWorld('electron', {
  ipcRenderer: {
    invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),
  },
});
```

## Provider Architecture

### BaseProvider Abstract Class
All providers extend `BaseProvider` and implement:

```typescript
abstract class BaseProvider {
  abstract authenticate(): Promise<boolean>;
  abstract getUsage(): Promise<UsageData | null>;
  abstract logout(): Promise<void>;
}
```

### Provider Implementation Pattern
1. Handle auth method (OAuth, cookies, API key)
2. Fetch usage data from provider API
3. Map response to `UsageData` interface
4. Cache results with timestamp
5. Return null on error (let manager handle retry)

```typescript
class ClaudeProvider extends BaseProvider {
  async getUsage(): Promise<UsageData | null> {
    try {
      const session = await this.getSession(); // OAuth
      const response = await fetch('https://api.anthropic.com/usage', {
        headers: { 'Authorization': `Bearer ${session.token}` }
      });
      const data = await response.json();
      return this.mapResponse(data); // Map to UsageData
    } catch (error) {
      console.error('Claude usage fetch failed:', error);
      return null;
    }
  }
}
```

## Error Handling

### Error Types
- **Authentication**: Provider credential expired/invalid
- **Network**: API unreachable, rate limited
- **Parsing**: API response format unexpected
- **Configuration**: User settings invalid

### Error Handling Pattern
```typescript
try {
  const usage = await provider.getUsage();
  if (!usage) {
    status.error = 'Failed to fetch usage';
    status.authenticated = false;
  }
} catch (error) {
  if (error.code === 401) {
    status.error = 'Authentication failed';
  } else if (error.code === 429) {
    status.error = 'Rate limited - retrying in 5 min';
  } else {
    status.error = 'Network error';
  }
}
```

### User Feedback
- Store errors in `ProviderStatus.error` (display in UI)
- Log stack traces to console (dev) and file (prod)
- Never expose sensitive info in error messages
- Retry failed API calls with exponential backoff

## File Organization

### Source Structure
```
src/
├── main/
│   ├── index.ts              # LumexApp singleton, tray, windows
│   ├── preload.ts            # IPC bridge (context isolation)
│   ├── providers/
│   │   ├── base.ts           # Abstract BaseProvider
│   │   ├── manager.ts        # ProviderManager orchestration
│   │   ├── claude.ts         # Claude OAuth implementation
│   │   ├── cursor.ts         # Cursor cookies + API key
│   │   ├── copilot.ts        # GitHub Copilot device flow
│   │   ├── gemini.ts         # Gemini API key
│   │   ├── codex.ts          # OpenAI Billing API
│   │   └── index.ts          # Export all providers
│   └── utils/
│       ├── cookies.ts        # Browser cookie reader
│       └── tray-icon.ts      # Dynamic PNG icon generator
├── renderer/
│   ├── main.tsx              # React root
│   ├── App.tsx               # Settings window (373 lines)
│   ├── popup.tsx             # Popup widget (438 lines)
│   ├── styles.css            # Settings styles
│   └── popup.css             # Popup styles
└── shared/
    └── types/
        ├── index.ts          # All TypeScript interfaces
        └── index.d.ts        # Ambient types (window.electron)
```

### Max File Sizes
- React components: 300 lines
- Provider implementations: 200 lines
- Utility modules: 150 lines
- Config/Constants: 100 lines

## Testing Standards

### Unit Tests
- Test pure functions and utilities
- Test provider auth flows with mocked APIs
- Test data transformation (response mapping)
- Min 80% code coverage

### Integration Tests
- Test IPC channel communication
- Test provider manager orchestration
- Test settings persistence

### E2E Tests
- Test full user flows (auth → fetch usage → update UI)
- Test error recovery
- Test cross-platform UI rendering

### Test Structure
```typescript
describe('ClaudeProvider', () => {
  describe('getUsage()', () => {
    it('should return usage data when authenticated', async () => {
      const provider = new ClaudeProvider();
      const usage = await provider.getUsage();
      expect(usage?.sessionUsed).toBeGreaterThanOrEqual(0);
    });

    it('should return null on authentication error', async () => {
      const provider = new ClaudeProvider();
      const usage = await provider.getUsage();
      expect(usage).toBeNull();
    });
  });
});
```

## Security Best Practices

### Authentication
- Use system keychain for OAuth tokens (macOS/Linux)
- Use credential-manager (Windows)
- Never log tokens or credentials
- Rotate tokens on expiration
- Validate certificate chains for HTTPS

### Data Storage
- Use electron-store with encryption option
- Never store plaintext credentials
- Clear sensitive data on logout
- Use secure temporary file storage

### IPC Security
- Validate all IPC messages
- Type-check arguments before processing
- Never pass sensitive data via IPC
- Use cryptographic signatures for critical operations

### API Security
- Validate all API responses
- Implement rate limiting locally
- Use exponential backoff
- Report security issues responsibly

## Performance Guidelines

### Rendering
- Lazy load provider tabs (don't render until visible)
- Memoize expensive React components
- Use CSS transforms for animations
- Throttle window resize handlers

### Data Fetching
- Cache provider data with timestamps
- Implement request deduplication
- Use stale-while-revalidate pattern
- Timeout requests after 10 seconds

### Memory
- Cleanup intervals and timeouts
- Destroy windows before quitting
- Monitor memory usage in dev tools
- Target < 100MB idle memory

## Code Review Checklist

- [ ] TypeScript compiles with no errors
- [ ] All interfaces defined in shared/types
- [ ] No console.log in production code
- [ ] Error handling for all async operations
- [ ] IPC channels properly typed
- [ ] No hardcoded API keys or credentials
- [ ] CSS uses variables, not hardcoded colors
- [ ] Components under 300 lines
- [ ] Tests added for new functionality
- [ ] Security review for credential handling
