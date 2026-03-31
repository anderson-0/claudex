import React, { useEffect, useState } from 'react';
import { AppSettings, ProviderName, ProviderStatus, defaultSettings } from '../shared/types';

const providerIcons: Record<ProviderName, string> = {
  claude: 'C',
  cursor: '▶',
  copilot: '◉',
  gemini: 'G',
  codex: 'O',
  windsurf: 'W',
  kiro: 'K',
  zai: 'Z',
};

// Providers that use API key authentication
const apiKeyProviders: ProviderName[] = ['cursor', 'codex', 'gemini'];

// Provider API key configuration
const apiKeyProviderConfig: Record<string, { title: string; url: string; placeholder: string }> = {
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
};

function App() {
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [apiKeyModalProvider, setApiKeyModalProvider] = useState<ProviderName>('cursor');
  const [apiKeyInput, setApiKeyInput] = useState('');

  useEffect(() => {
    loadData();

    // Listen for provider updates
    const cleanup = window.api.onProviderUpdate((newProviders) => {
      setProviders(newProviders);
      setLastRefresh(new Date());
    });

    return cleanup;
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [providerData, settingsData] = await Promise.all([
        window.api.getProviders(),
        window.api.getSettings(),
      ]);
      setProviders(providerData);
      setSettings(settingsData);
      setLastRefresh(new Date());
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  }

  async function toggleProvider(name: ProviderName) {
    const newSettings = {
      ...settings,
      providers: {
        ...settings.providers,
        [name]: {
          ...settings.providers[name],
          enabled: !settings.providers[name].enabled,
        },
      },
    };
    setSettings(newSettings);
    await window.api.saveSettings(newSettings);

    // Refresh providers after toggle
    const newProviders = await window.api.refreshAll();
    setProviders(newProviders);
    setLastRefresh(new Date());
  }

  async function handleRefresh() {
    const newProviders = await window.api.refreshAll();
    setProviders(newProviders);
    setLastRefresh(new Date());
  }

  async function handleAuthenticate(name: ProviderName) {
    // For API key providers, show the modal
    if (apiKeyProviders.includes(name)) {
      setApiKeyModalProvider(name);
      setApiKeyInput('');
      setShowApiKeyModal(true);
      return;
    }

    const success = await window.api.authenticateProvider(name);
    if (success) {
      const newProviders = await window.api.refreshAll();
      setProviders(newProviders);
    }
  }

  async function handleSaveApiKey() {
    if (!apiKeyInput.trim()) return;

    await window.api.setProviderApiKey(apiKeyModalProvider, apiKeyInput.trim());
    setShowApiKeyModal(false);
    setApiKeyInput('');

    const newProviders = await window.api.refreshAll();
    setProviders(newProviders);
  }

  async function handleSwitchClaudeAccount() {
    await window.api.switchClaudeAccount();
    const newProviders = await window.api.refreshAll();
    setProviders(newProviders);
  }

  function updateSetting<K extends keyof AppSettings>(
    key: K,
    value: AppSettings[K]
  ) {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    window.api.saveSettings(newSettings);
  }

  function getUsageBarClass(percent: number): string {
    if (percent >= 90) return 'danger';
    if (percent >= 75) return 'warning';
    return '';
  }

  function formatLastRefresh(): string {
    if (!lastRefresh) return 'Never';
    const now = new Date();
    const diff = Math.floor((now.getTime() - lastRefresh.getTime()) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    return lastRefresh.toLocaleTimeString();
  }

  if (loading) {
    return (
      <div className="app">
        <div className="loading">
          <div className="spinner" />
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Lumex</h1>
          <span className="version">AI Usage Monitor</span>
        </div>
        <button onClick={handleRefresh}>Refresh</button>
      </header>

      <section className="section">
        <h2 className="section-title">Providers</h2>
        <div className="provider-list">
          {providers.map((provider) => (
            <div key={provider.name} className="provider-item">
              <div className="provider-info">
                <div className="provider-icon">
                  {providerIcons[provider.name]}
                </div>
                <div className="provider-details">
                  <h3>{provider.displayName}</h3>
                  <span
                    className={`provider-status ${
                      provider.authenticated
                        ? 'authenticated'
                        : provider.error
                        ? 'error'
                        : ''
                    }`}
                  >
                    {provider.authenticated
                      ? provider.usage
                        ? `${Math.round(provider.usage.sessionUsed)}% session / ${Math.round(provider.usage.weeklyUsed)}% weekly`
                        : 'Connected'
                      : provider.error || 'Not connected'}
                  </span>
                </div>
              </div>
              <div className="provider-actions">
                {provider.enabled && provider.authenticated && provider.usage && (
                  <div className="usage-bars">
                    <div className="usage-bar" title="Session usage">
                      <div
                        className={`usage-bar-fill ${getUsageBarClass(provider.usage.sessionUsed)}`}
                        style={{ height: `${provider.usage.sessionUsed}%` }}
                      />
                    </div>
                    <div className="usage-bar" title="Weekly usage">
                      <div
                        className={`usage-bar-fill ${getUsageBarClass(provider.usage.weeklyUsed)}`}
                        style={{ height: `${provider.usage.weeklyUsed}%` }}
                      />
                    </div>
                  </div>
                )}
                {provider.enabled && !provider.authenticated && (
                  <button
                    className="secondary"
                    onClick={() => handleAuthenticate(provider.name)}
                  >
                    Connect
                  </button>
                )}
                {provider.enabled && provider.authenticated && provider.name === 'claude' && (
                  <button
                    className="secondary small"
                    onClick={handleSwitchClaudeAccount}
                    title="Switch Claude account"
                  >
                    Switch
                  </button>
                )}
                {provider.enabled && provider.authenticated && apiKeyProviders.includes(provider.name) && (
                  <button
                    className="secondary small"
                    onClick={() => handleAuthenticate(provider.name)}
                    title="Edit API key"
                  >
                    Edit Key
                  </button>
                )}
                <div
                  className={`toggle ${settings.providers[provider.name]?.enabled ? 'active' : ''}`}
                  onClick={() => toggleProvider(provider.name)}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2 className="section-title">Settings</h2>

        <div className="setting-row">
          <div>
            <div className="setting-label">Refresh interval</div>
            <div className="setting-description">
              How often to check usage limits
            </div>
          </div>
          <select
            value={settings.refreshInterval}
            onChange={(e) =>
              updateSetting('refreshInterval', parseInt(e.target.value))
            }
          >
            <option value={60}>1 minute</option>
            <option value={300}>5 minutes</option>
            <option value={600}>10 minutes</option>
            <option value={1800}>30 minutes</option>
          </select>
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-label">Theme</div>
            <div className="setting-description">
              Appearance of the settings window
            </div>
          </div>
          <select
            value={settings.theme}
            onChange={(e) =>
              updateSetting('theme', e.target.value as AppSettings['theme'])
            }
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-label">Start at login</div>
            <div className="setting-description">
              Launch Lumex when you log in
            </div>
          </div>
          <div
            className={`toggle ${settings.startAtLogin ? 'active' : ''}`}
            onClick={() => updateSetting('startAtLogin', !settings.startAtLogin)}
          />
        </div>
      </section>

      <footer className="footer">
        <span className="refresh-info">Last updated: {formatLastRefresh()}</span>
        <button className="secondary" onClick={() => window.api.quitApp()}>
          Quit Lumex
        </button>
      </footer>

      {/* API Key Modal */}
      {showApiKeyModal && (
        <div className="modal-overlay" onClick={() => setShowApiKeyModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{apiKeyProviderConfig[apiKeyModalProvider]?.title || 'API Key'}</h3>
              <button className="modal-close" onClick={() => setShowApiKeyModal(false)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <p className="modal-description">
                Get your API key from{' '}
                <a
                  href={apiKeyProviderConfig[apiKeyModalProvider]?.url || '#'}
                  target="_blank"
                  rel="noreferrer"
                >
                  {apiKeyModalProvider === 'cursor'
                    ? 'Cursor Settings'
                    : apiKeyModalProvider === 'codex'
                    ? 'OpenAI Platform'
                    : apiKeyModalProvider === 'gemini'
                    ? 'Google AI Studio'
                    : 'Settings'}
                </a>
              </p>
              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={apiKeyProviderConfig[apiKeyModalProvider]?.placeholder || 'Enter API key...'}
                className="api-key-input"
                autoFocus
              />
            </div>
            <div className="modal-footer">
              <button className="secondary" onClick={() => setShowApiKeyModal(false)}>
                Cancel
              </button>
              <button onClick={handleSaveApiKey} disabled={!apiKeyInput.trim()}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
