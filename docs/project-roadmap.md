# Project Roadmap

## Current Status (Q4 2025 - Q1 2026)

### Phase 1: Core Foundation - ACTIVE

**Status**: Alpha/Development

**Completed**:
- ✅ Electron 28 + React 18 + TypeScript setup
- ✅ IPC bridge with 16 typed channels
- ✅ Provider base architecture
- ✅ Core providers: Claude, Cursor, Copilot, Gemini, Codex
- ✅ Dual UI: Popup widget + settings window
- ✅ Tray icon with dynamic progress bars
- ✅ Dark/light theme support
- ✅ Settings persistence (electron-store)
- ✅ Auto-refresh timer (5-minute interval)
- ✅ Cross-platform build (macOS, Windows, Linux)

**In Progress**:
- [ ] Final testing on all platforms
- [ ] Error handling and recovery flows
- [ ] User feedback and edge cases
- [ ] Security audit (credential handling)

**Blockers**: None

**Success Criteria**:
- All 5 core providers authenticate successfully
- Popup loads and updates < 500ms
- Settings persist across restarts
- Zero unhandled errors in 7-day test
- Memory usage < 100MB at idle
- All three platforms build without errors

---

## Phase 2: Provider Expansion (Q1-Q2 2026)

**Scope**: Add remaining planned providers and enhance existing ones

### 2.1 Windsurf Integration
**Timeline**: 2-3 weeks

**Tasks**:
- [ ] Analyze Windsurf API/auth method (likely cookies like Cursor)
- [ ] Extend CookieReader to support Windsurf profile directory
- [ ] Create WindsurfProvider extending BaseProvider
- [ ] Implement usage data parsing
- [ ] Add UI for API key input (if needed)
- [ ] Test on all platforms
- [ ] Update documentation

**Acceptance Criteria**:
- [ ] Windsurf usage displays in popup
- [ ] Real-time updates every 5 minutes
- [ ] Handles auth failures gracefully
- [ ] Zero memory leaks

### 2.2 Kiro CLI Integration
**Timeline**: 2-3 weeks

**Tasks**:
- [ ] Research Kiro CLI interface and output format
- [ ] Create KiroProvider with CLI execution
- [ ] Implement stdout parsing to UsageData
- [ ] Handle CLI not installed / version mismatch
- [ ] Create settings UI for CLI path configuration
- [ ] Test on Linux/macOS/Windows
- [ ] Error recovery (CLI timeout, invalid output)

**Acceptance Criteria**:
- [ ] Provider detects Kiro CLI installation
- [ ] Parses output correctly
- [ ] Falls back to error state if CLI unavailable
- [ ] No shell injection vulnerabilities

### 2.3 Zai Token Authentication
**Timeline**: 1-2 weeks

**Tasks**:
- [ ] Understand Zai auth token mechanism
- [ ] Create ZaiProvider with token-based auth
- [ ] Add token input modal in settings
- [ ] Implement token refresh logic (if applicable)
- [ ] Test auth flow

**Acceptance Criteria**:
- [ ] Token stored securely
- [ ] Token refresh works transparently
- [ ] Error handling for expired tokens

### 2.4 Provider Improvements
**Timeline**: Ongoing

**Tasks**:
- [ ] Better error messages (API changes, rate limits)
- [ ] Exponential backoff for failed requests
- [ ] Request timeout handling (10 second limit)
- [ ] Rate limit detection and graceful degradation
- [ ] Retry logic with jitter

**Metrics**:
- Reduce "Failed to fetch usage" errors by 50%
- Handle API rate limits without crashing
- Clear error messages for users

---

## Phase 3: Testing & Polish (Q2 2026)

**Scope**: Comprehensive testing, performance optimization, UI refinements

### 3.1 Testing Infrastructure
**Timeline**: 3-4 weeks

**Tasks**:
- [ ] Set up Jest for unit tests
- [ ] Create provider tests (mock APIs)
- [ ] Create IPC communication tests
- [ ] Create E2E tests with Puppeteer
- [ ] GitHub Actions CI/CD pipeline
- [ ] Code coverage reports (target 80%)

**Test Categories**:
- Unit: Provider auth flows, data parsing
- Integration: IPC channel communication
- E2E: Full user workflows (auth → fetch usage → update UI)
- Performance: Startup time, memory usage, refresh speed

### 3.2 Performance Optimization
**Timeline**: 2-3 weeks

**Tasks**:
- [ ] Profile startup time (target < 1s)
- [ ] Memory profiling (target < 100MB)
- [ ] Bundle size analysis (target < 150MB)
- [ ] Lazy load provider tabs (don't render until visible)
- [ ] Memoize expensive React components
- [ ] Request deduplication in ProviderManager

**Measurements**:
- Startup time: before 1.5s → target 0.8s
- Memory idle: before 80MB → target 60MB
- CPU usage: < 1% at idle

### 3.3 UI/UX Refinements
**Timeline**: 1-2 weeks

**Tasks**:
- [ ] Polish error states and messages
- [ ] Add loading indicators (spinner on refresh)
- [ ] Improve provider authentication flow
- [ ] Better visual feedback for disabled providers
- [ ] Keyboard shortcuts (Cmd+, for settings on Mac)
- [ ] Accessibility audit (WCAG AA compliance)

**Improvements**:
- Better contrast ratios
- Keyboard navigation support
- Screen reader support
- Reduced animation jank

### 3.4 Platform-Specific Testing
**Timeline**: 1-2 weeks per platform

**macOS**:
- [ ] Notarization for App Store (optional)
- [ ] Dark mode preference detection
- [ ] Dock icon hiding works
- [ ] Keychain integration secure
- [ ] Tested on macOS 11.x, 12.x, 13.x, Sonoma

**Windows**:
- [ ] Tested on Windows 10, 11
- [ ] Credential Manager integration works
- [ ] Taskbar behavior correct
- [ ] No admin rights required
- [ ] Works with Windows Defender/antivirus

**Linux**:
- [ ] Tested on Ubuntu 20.04, 22.04
- [ ] AppImage distribution works
- [ ] DEB package installs correctly
- [ ] Tray icon shows in common desktop environments

---

## Phase 4: Advanced Features (Q3 2026+)

**Scope**: Usage history, analytics, extended functionality

### 4.1 Usage History & Trending
**Timeline**: 4-6 weeks

**Tasks**:
- [ ] Use better-sqlite3 to store usage history
- [ ] Daily snapshots of usage percentages
- [ ] Chart generation (line graphs, area charts)
- [ ] Usage forecast (based on current pace)
- [ ] Weekly/monthly summaries

**Features**:
- 30-day usage history
- Trend indicators (↑ faster pace, ↓ slower pace)
- Reset prediction
- Cost trend analysis

### 4.2 Notifications & Alerts
**Timeline**: 2-3 weeks

**Tasks**:
- [ ] Native notifications (via Electron)
- [ ] Alert thresholds (70%, 90%, 100%)
- [ ] Quiet hours (don't notify during sleep)
- [ ] Custom alert sounds
- [ ] Notification history/log

**Alert Types**:
- Usage at 70% (yellow warning)
- Usage at 90% (orange critical)
- Usage at 100% (red limit reached)
- New period started (reset notification)

### 4.3 Custom Themes
**Timeline**: 2 weeks

**Tasks**:
- [ ] Built-in themes (light, dark, high contrast)
- [ ] Custom color picker for accent color
- [ ] Font size adjustment
- [ ] Export/import theme configurations
- [ ] Community theme sharing (future)

**Themes Included**:
- Default (current light/dark)
- High Contrast
- Solarized Light/Dark
- Dracula
- Nord

### 4.4 Multi-Account Support
**Timeline**: 3-4 weeks

**Tasks**:
- [ ] Store multiple accounts per provider
- [ ] Account switcher in popup
- [ ] Separate usage tracking per account
- [ ] Account-specific settings
- [ ] Quick account switcher in tray menu

**Benefits**:
- Support work + personal accounts
- Team account monitoring
- Easy switching without re-auth

### 4.5 Web Dashboard
**Timeline**: 4-5 weeks

**Tasks**:
- [ ] Local HTTP server in main process
- [ ] Dashboard served on `localhost:3000`
- [ ] Full usage history visualization
- [ ] Account management UI
- [ ] Real-time updates via WebSocket
- [ ] Export data (CSV, JSON)

**Pages**:
- Dashboard (overview + charts)
- Provider details
- Account management
- Settings
- About

---

## Phase 5: Expansion (Q4 2026+)

### 5.1 CLI Tool
**Tasks**:
- [ ] Standalone CLI for usage queries
- [ ] JSON output format
- [ ] Bash completions
- [ ] Integration with shell scripts

**Example Usage**:
```bash
lumex-cli status               # Show all providers
lumex-cli status claude        # Show Claude usage
lumex-cli history --days 7     # Last 7 days
lumex-cli export --csv         # Export to CSV
```

### 5.2 Mobile Companion
**Scope**: iOS/Android app to check usage on-the-go

**Features**:
- Local network sync with desktop app
- Push notifications for usage alerts
- Quick glance widget
- Auth account management

### 5.3 Team Dashboard
**Scope**: Shared usage monitoring for teams

**Features**:
- Aggregate team usage
- Per-user breakdown
- Budget tracking
- Shared alert settings

### 5.4 Provider Integrations
**Scope**: Direct integrations beyond status monitoring

**Possibilities**:
- Slack bot (usage alerts in Slack)
- GitHub Actions (usage in CI/CD)
- Analytics export (to Data Lake)
- Auto-disabling features when limit reached

---

## Technical Debt & Known Issues

### Current (Alpha)
- [ ] No error logging system (log to file for support)
- [ ] No automated tests
- [ ] Limited error recovery
- [ ] No usage history
- [ ] No analytics

### Priority Fixes
1. Implement structured error logging (high priority)
2. Add unit test framework (high priority)
3. Improve rate limit handling (medium priority)
4. Add request caching to prevent API hammering (medium priority)
5. Implement graceful provider fallback (medium priority)

---

## Release Schedule

### Current Release (Alpha)
- Version: 1.0.0-alpha.1
- Date: January 2026
- Platforms: macOS, Windows, Linux
- Status: Development

### Phase 1 Release (Beta)
- Version: 1.0.0-beta.1
- ETA: March 2026
- Changes: Bug fixes, performance optimization, improved error handling

### Phase 2 Release (v1.0)
- Version: 1.0.0
- ETA: May 2026
- Changes: All core providers, full testing, production-ready

### Phase 3 Release (v1.1)
- Version: 1.1.0
- ETA: August 2026
- Changes: Usage history, notifications, custom themes

### Phase 4+ (v2.0+)
- Ongoing quarterly releases
- Feature-driven versioning

---

## Success Metrics

### Adoption
- [ ] 1,000 downloads in first month
- [ ] 100 active users by end of Q1 2026
- [ ] 4.5+ star rating on GitHub

### Quality
- [ ] < 1% error rate
- [ ] 99% uptime (local app)
- [ ] < 5 unresolved issues at any time
- [ ] 80%+ test coverage

### Performance
- [ ] Startup < 1 second
- [ ] Memory < 100MB
- [ ] CPU < 1% at idle
- [ ] Provider refresh < 5 seconds

### User Satisfaction
- [ ] "Works as expected" on all platforms
- [ ] "Easy to use" interface
- [ ] "Accurate" usage reporting
- [ ] "Lightweight" app footprint

---

## Priority Matrix

| Initiative | Impact | Effort | Priority |
|-----------|--------|--------|----------|
| Windsurf provider | High | Medium | P0 (Q1) |
| Unit tests | High | High | P0 (Q2) |
| Usage history | High | High | P1 (Q2) |
| Notifications | Medium | Low | P1 (Q2) |
| CLI tool | Medium | Medium | P2 (Q3) |
| Mobile app | High | Very High | P2 (Q4+) |
| Web dashboard | Medium | High | P2 (Q3) |

---

## Feedback & Adjustments

This roadmap is flexible and will be adjusted based on:
- User feedback and feature requests
- Platform issues or unexpected blockers
- Community contributions
- Market changes in AI coding assistant landscape

**Last Updated**: January 2026
**Next Review**: April 2026 (end of Phase 1/start of Phase 2)
