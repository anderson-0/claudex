# Lumex/CodexBar Provider Integrations Scout Report

**Date:** 2026-01-27  
**Scope:** AI Coding Assistant Provider Implementations  
**Files Analyzed:** 7 provider files (1,592 total lines)

---

## Executive Summary

The CodexBar Electron app implements a **plugin architecture** for integrating with multiple AI coding assistant services. Five providers are fully implemented (Claude, Cursor, Copilot, Gemini, OpenAI), managed through a centralized ProviderManager that handles authentication, usage data fetching, and settings persistence.

**Architecture:** Base class + Factory pattern with manager orchestration  
**Auth Methods:** OAuth (Claude), Cookies (Cursor), Device Flow (Copilot), API Keys (Gemini, OpenAI)  
**Storage:** Electron Store for settings persistence, platform keychains for tokens  
**Error Handling:** Graceful fallbacks with user-friendly error messages

---

## 1. Provider Architecture Pattern

### Base Class Design

**File:** `/src/main/providers/base.ts` (77 lines)

```typescript
export abstract class BaseProvider {
  abstract readonly name: ProviderName;
  abstract readonly displayName: string;
  
  protected enabled: boolean = false;
  protected authenticated: boolean = false;
  protected usage?: UsageData;
  protected error?: string;
  
  abstract fetchUsage(): Promise<UsageData | null>;
  abstract authenticate(): Promise<boolean>;
  abstract checkAuthentication(): Promise<boolean>;
}
```

**Interface Contract:**
- `fetchUsage()`: Retrieve usage limits, reset times, and current utilization
- `authenticate()`: Initiate authentication workflow (OAuth, device flow, etc.)
- `checkAuthentication()`: Verify existing credentials are still valid
- `refresh()`: Orchestrate authentication check + usage fetch with error handling

**Key Protected Methods:**
- `formatResetTime()`: Humanize time-to-reset (e.g., "2h 15m", "1d 3h")
- `getStatus()`: Return current provider state (enabled, authenticated, usage, error)

**State Management:**
```typescript
protected enabled: boolean = false;          // User setting
protected authenticated: boolean = false;    // Current auth status
protected usage?: UsageData;                 // Latest usage snapshot
protected error?: string;                    // Last error message
```

### Manager (Orchestration)

**File:** `/src/main/providers/manager.ts` (201 lines)

**Responsibilities:**
1. **Provider Registration** - Initialize all 5 providers on construction
2. **Settings Sync** - Load/update provider settings from Electron Store
3. **API Key Management** - Store and retrieve API keys per provider
4. **Parallel Refresh** - Refresh all enabled providers concurrently
5. **Account Switching** - Special handling for Claude multi-account support

**Key Methods:**
```typescript
// Get specific provider status
getProvider(name: ProviderName): BaseProvider
get(name: ProviderName): ProviderStatus
getAll(): ProviderStatus[]

// Refresh operations
refresh(name: ProviderName): Promise<ProviderStatus>
refreshAll(): Promise<ProviderStatus[]>  // Parallel

// API key management
setProviderApiKey(name, apiKey): boolean
getProviderApiKey(name): string | null

// Special: Claude account switching
switchClaudeAccount(): Promise<boolean>
```

**Provider Initialization:**
```typescript
const allProviders: BaseProvider[] = [
  new ClaudeProvider(),
  new CursorProvider(),
  new CopilotProvider(),
  new CodexProvider(),
  new GeminiProvider(),
];
```

---

## 2. Authentication Methods

### Claude (OAuth Flow)

**File:** `/src/main/providers/claude.ts` (226 lines)  
**Status:** FULLY IMPLEMENTED

**Auth Strategy:**
- Platform-aware credential retrieval from OS keychains
- Fallback to Claude CLI detection

**Credentials Storage:**

| Platform | Storage Location | Method |
|----------|------------------|--------|
| macOS | Keychain | `security find-generic-password` |
| Linux | libsecret | `secret-tool lookup` |
| Windows | Credential Manager | PowerShell Get-StoredCredential |

**Token Format:**
```typescript
interface ClaudeCredentials {
  claudeAiOauth?: {
    accessToken: string;
    refreshToken?: string;
    expiresAt?: string;
  };
}
```

**API Endpoint:**
- URL: `https://api.anthropic.com/api/oauth/usage`
- Headers: `Authorization: Bearer {accessToken}`, `anthropic-beta: oauth-2025-04-20`
- Response: Usage percentages + reset times for 5-hour, 7-day, and Sonnet-specific limits

**Account Switching:**
```typescript
clearToken(): void   // Clears cached token for re-auth
```

---

### Cursor (Cookie + API Key Hybrid)

**File:** `/src/main/providers/cursor.ts` (324 lines)  
**Status:** FULLY IMPLEMENTED

**Auth Strategy:**
1. **Primary:** API Key via Basic Auth (`Authorization: Basic {base64(apiKey:)}`)
2. **Fallback:** Session cookies from cursor.com
3. **Tertiary:** Legacy `/api/usage` endpoint

**Cookie Names Recognized:**
```
- WorkosCursorSessionToken
- __Secure-next-auth.session-token
- next-auth.session-token
```

**Usage Endpoints:**

| Endpoint | Requires | Returns |
|----------|----------|---------|
| `/api/usage-summary` | Cookies | `planUsage`, `billingPeriod`, `onDemand` |
| `/api/auth/me` | Cookies | User ID for legacy endpoint |
| `/api/usage?user={id}` | Cookies | `used`, `limit` (cents) |

**API Key Auth:**
```typescript
const authHeader = Buffer.from(`${this.apiKey}:`).toString('base64');
request.setHeader('Authorization', `Basic ${authHeader}`);
```

---

### Copilot (GitHub Device Flow)

**File:** `/src/main/providers/copilot.ts` (332 lines)  
**Status:** FULLY IMPLEMENTED

**Auth Strategy:** GitHub Device Code OAuth Flow

**Process:**
1. Request device code from `https://github.com/login/device/code`
2. Open user's browser to verification URI
3. Poll `https://github.com/login/oauth/access_token` with device code
4. Save token to `~/.lumex/copilot_token` (mode 0o600)

**GitHub Client ID:** `Iv1.b507a08c87ecfe98` (hardcoded, Copilot client)

**Token Sources (fallback):**
1. VS Code Copilot settings (cross-platform paths)
2. GitHub CLI config at `~/.config/gh/hosts.yml`
3. Saved token at `~/.lumex/copilot_token`

**Usage API:**
```
GET https://api.github.com/copilot/usage
Authorization: Bearer {token}
```

**Usage Response:**
```typescript
interface CopilotUsageResponse {
  chat_usage: {
    chat_daily_limit: number;
    chat_daily_used: number;
    premium_chat_daily_limit: number;
    premium_chat_daily_used: number;
  };
  code_completion_usage: {
    daily_limit: number;
    daily_used: number;
  };
}
```

---

### Gemini (API Key Only)

**File:** `/src/main/providers/gemini.ts` (160 lines)  
**Status:** FULLY IMPLEMENTED (with local usage tracking)

**Auth Strategy:** Google API Key verification via models endpoint

**Key Characteristics:**
- **No server-side usage API** - Google doesn't expose Gemini API usage via API
- **Local usage tracking** - Counters auto-reset daily/weekly
- **Rate limits:** 60 req/min (free), 1500 req/day (free tier)

**Authentication Check:**
```
GET https://generativelanguage.googleapis.com/v1beta/models?key={apiKey}
Response: 200 = valid, 401+ = invalid
```

**Local Usage Tracking:**
```typescript
private localUsage = {
  todayRequests: 0,
  weekRequests: number;
  lastResetDay: string;        // Compared to new Date().toDateString()
  lastResetWeek: number;       // ISO week number
}

// Call when making Gemini requests:
incrementUsage()
```

---

### OpenAI/Codex (API Key)

**File:** `/src/main/providers/codex.ts` (272 lines)  
**Status:** FULLY IMPLEMENTED

**Auth Strategy:** Bearer token with API key

**Key Verification:**
```
GET https://api.openai.com/v1/models
Authorization: Bearer {apiKey}
Response: 200 = valid
```

**Usage APIs:**

| Endpoint | Purpose | Returns |
|----------|---------|---------|
| `/v1/dashboard/billing/subscription` | Billing limits | `hard_limit_usd`, `soft_limit_usd`, plan info |
| `/v1/dashboard/billing/usage` | Token usage | `daily_costs[].line_items[].cost` |

**Query Parameters:**
```
start_date=YYYY-MM-DD
end_date=YYYY-MM-DD
```

---

## 3. API Endpoints Summary

### Claude (Anthropic)
```
Endpoint: https://api.anthropic.com/api/oauth/usage
Method: GET
Auth: Bearer {accessToken}
Beta Header: oauth-2025-04-20
Response: { five_hour, seven_day, seven_day_sonnet } with utilization % + reset times
```

### Cursor
```
Endpoints:
  1. https://www.cursor.com/api/usage-summary      (preferred)
  2. https://www.cursor.com/api/auth/me            (get user ID)
  3. https://www.cursor.com/api/usage?user={id}    (legacy)
  
Auth: Cookies OR Basic {base64(apiKey:)}
```

### Copilot (GitHub)
```
Endpoint: https://api.github.com/copilot/usage
Method: GET
Auth: Bearer {accessToken}
```

### Gemini (Google)
```
Endpoint: https://generativelanguage.googleapis.com/v1beta/models
Method: GET
Auth: Query param key={apiKey}
Note: No usage endpoint available
```

### OpenAI
```
Endpoints:
  1. https://api.openai.com/v1/dashboard/billing/subscription
  2. https://api.openai.com/v1/dashboard/billing/usage?start_date=X&end_date=Y
  
Auth: Bearer {apiKey}
```

---

## 4. Data Models

### UsageData (Shared Contract)

```typescript
interface UsageData {
  // Session usage (varies by provider semantics)
  sessionUsed: number;           // Percentage (0-100)
  sessionLimit: number;          // Upper bound for display
  sessionResetTime?: Date;       // When counter resets
  
  // Weekly/monthly usage
  weeklyUsed: number;            // Percentage (0-100)
  weeklyLimit: number;
  weeklyResetTime?: Date;
  
  // Provider-specific (optional)
  sonnetUsed?: number;           // Claude only
  sonnetResetTime?: Date;        // Claude only
  creditsUsed?: number;          // OpenAI only (USD)
  creditsTotal?: number;         // OpenAI only (USD)
  
  // Metadata
  lastUpdated: Date;
}
```

### Provider-Specific Usage Models

#### Claude
```typescript
interface ClaudeOAuthUsageResponse {
  five_hour: {
    utilization: number;         // 0-100%
    resets_at: string;           // ISO 8601
  };
  seven_day: {
    utilization: number;
    resets_at: string;
  };
  seven_day_sonnet?: {
    utilization: number;
    resets_at: string;
  } | null;
}
```

#### Cursor
```typescript
interface CursorUsageSummary {
  planUsage?: { used: number; limit: number; };      // In cents
  totalPercentUsed?: number;                          // 0-100%
  billingPeriod?: { start: string; end: string; };
  onDemand?: { used: number; limit: number; };
}
```

#### Copilot
```typescript
interface CopilotUsageResponse {
  chat_usage?: {
    chat_daily_limit: number;
    chat_daily_used: number;
    premium_chat_daily_limit: number;
    premium_chat_daily_used: number;
  };
  code_completion_usage?: {
    daily_limit: number;
    daily_used: number;
  };
}
```

#### OpenAI
```typescript
interface OpenAISubscriptionResponse {
  has_payment_method: boolean;
  hard_limit_usd: number;        // Monthly hard cap
  soft_limit_usd: number;        // Alert threshold
  plan: { title: string; id: string; };
}

interface OpenAIUsageResponse {
  data: Array<{
    n_requests: number;
    n_context_tokens_total: number;
    n_generated_tokens_total: number;
  }>;
}
```

---

## 5. Provider Implementation Status

| Provider | Status | Auth Method | Usage API | Notes |
|----------|--------|-------------|-----------|-------|
| **Claude** | ✅ FULL | OAuth (Keychain) | Yes | Account switching supported |
| **Cursor** | ✅ FULL | Cookies + API Key | Yes | Hybrid approach, multiple fallbacks |
| **Copilot** | ✅ FULL | Device Flow OAuth | Yes | GitHub integration |
| **Gemini** | ✅ FULL | API Key | Local tracking only | No server-side usage API |
| **OpenAI** | ✅ FULL | API Key | Yes | Billing-based, not rate-limit based |

**Planned/Possible Future Providers:**
- Comment in manager: "// Add more providers here as they're implemented"

---

## 6. Error Handling Strategy

### Base Provider Error Flow

```typescript
async refresh(): Promise<ProviderStatus> {
  if (!this.enabled) {
    return this.getStatus();  // Skip disabled providers
  }

  try {
    this.authenticated = await this.checkAuthentication();
    
    if (!this.authenticated) {
      this.error = 'Not authenticated';
      this.usage = undefined;
      return this.getStatus();
    }
    
    const usage = await this.fetchUsage();
    if (usage) {
      this.usage = usage;
      this.error = undefined;  // Clear on success
    }
  } catch (err) {
    this.error = err instanceof Error ? err.message : 'Unknown error';
  }
  
  return this.getStatus();
}
```

### Manager-Level Parallel Refresh

```typescript
async refreshAll(): Promise<ProviderStatus[]> {
  const enabledProviders = /* filter enabled only */;
  
  const refreshPromises = enabledProviders.map(async provider => {
    try {
      return await provider.refresh();
    } catch (error) {
      console.error(`Error refreshing ${provider.name}:`, error);
      return provider.getStatus();  // Return last known state
    }
  });
  
  return Promise.all(refreshPromises);
}
```

### Provider-Specific Error Handling

#### Claude
- **401 Unauthorized:** Clear token cache, trigger re-auth prompt
- **Parse error:** Log and return null (usage remains undefined)
- **Network error:** Return null gracefully

#### Cursor
- **Auth failure:** Return placeholder with 0/100% usage (connected but unknown)
- **Cookie invalid:** Fall back to API key or legacy endpoint
- **All APIs fail:** Return minimum viable UsageData

#### Copilot
- **Device flow timeout:** Abandon poll after max attempts
- **API error:** Return default usage (0/100%)

#### Gemini
- **No usage API:** Always return local-tracked usage (never null)

#### OpenAI
- **Subscription API fails but usage succeeds:** Use usage data alone
- **Both fail:** Return null

### Error Messages (User-Facing)

Stored in `provider.error` string:
- `'Not authenticated'` - User needs to authenticate
- `'Invalid API key'` - Cursor API key validation failure
- `'[Parsed error message]'` - Network or API errors

---

## 7. Key Implementation Details

### Token/Credential Caching

| Provider | Cache Location | Refresh Strategy |
|----------|----------------|------------------|
| Claude | In-memory (`this.accessToken`) | On auth check, from keychain on each fetch |
| Cursor | In-memory (`this.cookieHeader`) | On each auth check |
| Copilot | Disk file (`~/.lumex/copilot_token`) | Loaded at first auth check |
| Gemini | API key only | Passed externally via manager |
| OpenAI | API key only | Passed externally via manager |

### Usage Data Reset Times

| Provider | Session Period | Weekly Period | Reset Logic |
|----------|----------------|---------------|-------------|
| Claude | 5-hour window | 7-day window | Server-provided ISO dates |
| Cursor | Monthly cycle | Monthly cycle | `Date(now.getFullYear(), now.getMonth() + 1, 1)` |
| Copilot | Daily (UTC) | Daily (UTC) | `new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)` |
| Gemini | Daily | Weekly | `getEndOfDay()`, `getEndOfWeek()` |
| OpenAI | Daily | 7 days | `getEndOfDay()`, `getEndOfWeek()` |

### Network Layer

All providers use Electron's `net` module for HTTP requests:
```typescript
import { net } from 'electron';

const request = net.request({ method: 'GET', url });
request.setHeader('Authorization', ...);
request.on('response', (response) => { /* handle */ });
request.on('error', (error) => { /* handle */ });
request.end();
```

**Never uses Node.js http/https** - Uses Electron's proxy-aware networking.

---

## 8. Settings Persistence (Electron Store)

**Schema Structure:**
```typescript
{
  providers: {
    [providerName]: {
      enabled: boolean;
      apiKey?: string;           // For Cursor, Codex, Gemini
    }
  }
}
```

**Manager Integration:**
```typescript
// On startup: Load from store
const settings = this.store.get('providers')[provider.name];
provider.setEnabled(settings.enabled);
if (settings.apiKey) { provider.setApiKey(settings.apiKey); }

// On user change: Update store
const providers = this.store.get('providers');
providers[name].apiKey = apiKey || undefined;
this.store.set('providers', providers);
```

---

## 9. Platform Compatibility

### Supported Platforms

All 5 providers support:
- ✅ macOS
- ✅ Linux
- ✅ Windows

### Platform-Specific Notes

**macOS:**
- Claude: Uses `security` command (built-in Keychain)
- Copilot: Reads VS Code from `~/Library/Application Support/Code/...`

**Linux:**
- Claude: Uses `secret-tool` (libsecret)
- Copilot: Reads VS Code from `~/.config/Code/...`

**Windows:**
- Claude: PowerShell Credential Manager (best-effort)
- Copilot: Reads VS Code from `~/AppData/Roaming/Code/...`

---

## 10. Security Considerations

### Token Storage
- **Claude:** Platform keychain (secure, OS-managed)
- **Copilot:** File `~/.lumex/copilot_token` with mode 0o600 (user-only readable)
- **API Keys:** Memory-only, loaded from Electron Store on boot

### Network Security
- All APIs use HTTPS
- Authorization headers sent with Bearer or Basic auth
- User-Agent identifies as "Lumex/1.0.0"

### No Secrets in Code
- All hardcoded values are non-sensitive:
  - GitHub Client ID (public)
  - Anthropic beta headers (public)
  - API endpoints (public)

---

## 11. Limitations & Known Gaps

### Gemini (No Usage API)
- Google doesn't expose usage tracking for Gemini API
- Provider implements local request counting as workaround
- **Limitation:** Estimates only reflect local requests, not actual API usage

### OpenAI (Billing vs. Rate Limits)
- OpenAI usage API provides billing data, not rate limits
- No direct API for model-specific rate limit tracking
- **Limitation:** Usage percentages are estimates based on hard billing limits

### Cursor (Multiple Endpoints)
- Requires fallback chain due to API evolution
- Cookie-based auth less reliable than API key
- **Limitation:** May fail if Cursor changes cookie names or endpoints

### Copilot (Device Flow Complexity)
- Requires user interaction (browser approval)
- Token expiration not handled (static save)
- **Limitation:** No automatic token refresh

---

## 12. Code Quality Observations

### Strengths
✅ Clean separation of concerns (base class + implementations)
✅ Graceful error handling with fallbacks
✅ Platform-aware credential retrieval
✅ Parallel refresh capability in manager
✅ Consistent interface across all providers

### Areas for Enhancement
⚠️ **Token Refresh:** No automatic token refresh for OAuth providers
⚠️ **Timeout Handling:** Some providers lack explicit request timeouts
⚠️ **Type Safety:** Some `any` types in device flow polling (Copilot)
⚠️ **Comments:** Sparse documentation in some implementation details
⚠️ **Testing:** No visible test files for provider implementations

---

## 13. Integration Points

### Manager is Called From
Based on imports, likely called from:
- Main process event handlers (IPC from renderer)
- Settings/preferences window handlers
- Status bar/tray updates

### Provider Manager IPC Channels (Expected)
```typescript
// Common patterns:
ipcMain.handle('providers:refreshAll', () => providerManager.refreshAll())
ipcMain.handle('providers:get', (name) => providerManager.get(name))
ipcMain.handle('providers:authenticate', (name) => providerManager.authenticate(name))
ipcMain.handle('provider:setApiKey', (name, key) => providerManager.setProviderApiKey(name, key))
```

---

## 14. File Inventory

| File | Lines | Role |
|------|-------|------|
| `base.ts` | 77 | Abstract base class, interface definition, shared utilities |
| `manager.ts` | 201 | Factory, orchestration, settings sync, API key management |
| `claude.ts` | 226 | OAuth via keychain, Anthropic usage API |
| `cursor.ts` | 324 | Cookie + API key hybrid, multiple fallback endpoints |
| `copilot.ts` | 332 | GitHub device flow OAuth, Copilot usage API |
| `gemini.ts` | 160 | API key verification, local usage tracking |
| `codex.ts` | 272 | OpenAI API key, billing API integration |
| **TOTAL** | **1,592** | Complete provider integration system |

---

## Unresolved Questions

1. **Token Refresh:** How are expired OAuth tokens refreshed? Is there a scheduled token refresh mechanism, or does the app rely on expired token detection?

2. **Electron Store Schema:** What is the complete `AppSettings` type definition? Are there other settings sections besides `providers`?

3. **Renderer Integration:** Are provider statuses displayed in the UI? How frequently is `refreshAll()` called?

4. **Error Recovery:** When an authentication fails, what UX is shown to users? Is there an in-app UI to re-authenticate?

5. **Gemini Usage:** How is `incrementUsage()` called? Is there middleware in the Gemini request handler, or is it manual?

6. **Copilot Token Expiration:** What is the token lifespan, and how are expired tokens handled?

7. **Rate Limiting:** Does the app implement its own rate limiting on refresh cycles to avoid API quota exhaustion?

