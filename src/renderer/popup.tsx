import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ProviderName, ProviderStatus } from '../shared/types';
import './popup.css';

interface ExtendedUsage {
  sessionUsed: number;
  sessionResetTime?: Date;
  weeklyUsed: number;
  weeklyResetTime?: Date;
  sonnetUsed?: number;
  extraUsage?: {
    used: number;
    limit: number;
  };
  cost?: {
    today: number;
    todayTokens: number;
    month: number;
    monthTokens: number;
  };
}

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

// Modal for entering API key
function ApiKeyModal({
  providerName,
  onClose,
  onSave
}: {
  providerName: ProviderName;
  onClose: () => void;
  onSave: (apiKey: string) => void;
}) {
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);
  const config = apiKeyProviderConfig[providerName] || {
    title: 'API Key',
    url: '#',
    placeholder: 'Enter API key...',
  };

  const handleSave = async () => {
    if (!apiKey.trim()) return;
    setLoading(true);
    await onSave(apiKey.trim());
    setLoading(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Enter {config.title}</h3>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        <div className="modal-body">
          <p className="modal-description">
            Get your API key from{' '}
            <a href={config.url} target="_blank" rel="noreferrer">
              {providerName === 'cursor' ? 'Cursor Settings' :
               providerName === 'codex' ? 'OpenAI Platform' :
               providerName === 'gemini' ? 'Google AI Studio' : 'Settings'}
            </a>
          </p>
          <input
            type="password"
            value={apiKey}
            onChange={e => setApiKey(e.target.value)}
            placeholder={config.placeholder}
            className="api-key-input"
            autoFocus
          />
        </div>
        <div className="modal-footer">
          <button className="modal-button cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            className="modal-button save"
            onClick={handleSave}
            disabled={!apiKey.trim() || loading}
          >
            {loading ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

const providerConfig: Record<ProviderName, { icon: string; label: string; color: string }> = {
  codex: { icon: '⚡', label: 'Codex', color: '#10b981' },
  claude: { icon: '✳️', label: 'Claude', color: '#8b5cf6' },
  cursor: { icon: '▶', label: 'Cursor', color: '#3b82f6' },
  gemini: { icon: '✦', label: 'Gemini', color: '#f59e0b' },
  copilot: { icon: '◉', label: 'Copilot', color: '#6366f1' },
  windsurf: { icon: '🏄', label: 'Windsurf', color: '#06b6d4' },
  kiro: { icon: 'K', label: 'Kiro', color: '#ec4899' },
  zai: { icon: 'Z', label: 'z.ai', color: '#8b5cf6' },
};

// Providers that use API key authentication
const apiKeyProviders: ProviderName[] = ['cursor', 'codex', 'gemini'];

function Popup() {
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [activeTab, setActiveTab] = useState<ProviderName>('claude');
  const [loading, setLoading] = useState(true);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [apiKeyModalProvider, setApiKeyModalProvider] = useState<ProviderName>('cursor');

  useEffect(() => {
    loadProviders();

    const cleanup = window.api.onProviderUpdate((newProviders) => {
      setProviders(newProviders);
    });

    return cleanup;
  }, []);

  async function loadProviders() {
    setLoading(true);
    try {
      const data = await window.api.getProviders();
      setProviders(data);

      // Set active tab to first enabled provider
      const firstEnabled = data.find(p => p.enabled);
      if (firstEnabled) {
        setActiveTab(firstEnabled.name);
      }
    } catch (error) {
      console.error('Failed to load providers:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleRefresh() {
    await window.api.refreshAll();
  }

  async function handleConnect(name: ProviderName) {
    // For API key providers, show API key modal
    if (apiKeyProviders.includes(name)) {
      setApiKeyModalProvider(name);
      setShowApiKeyModal(true);
      return;
    }
    await window.api.authenticateProvider(name);
    await loadProviders();
  }

  async function handleSaveApiKey(apiKey: string) {
    await window.api.setProviderApiKey(apiKeyModalProvider, apiKey);
    // Refresh providers to validate the new API key
    const newProviders = await window.api.refreshAll();
    setProviders(newProviders);
    setShowApiKeyModal(false);
  }

  function openSettings() {
    window.api.openSettings();
  }

  function formatResetTime(date?: Date): string {
    if (!date) return '';
    const now = new Date();
    const diff = new Date(date).getTime() - now.getTime();
    if (diff <= 0) return 'now';

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (hours >= 24) {
      const days = Math.floor(hours / 24);
      return `${days}d ${hours % 24}h`;
    }
    return `${hours}h ${minutes}m`;
  }

  function getProgressColor(percent: number): string {
    if (percent >= 90) return 'red';
    if (percent >= 75) return 'orange';
    if (percent >= 50) return 'yellow';
    return 'green';
  }

  function formatTokens(tokens: number): string {
    if (tokens >= 1_000_000_000) return `${(tokens / 1_000_000_000).toFixed(1)}B tokens`;
    if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(0)}M tokens`;
    if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(0)}K tokens`;
    return `${tokens} tokens`;
  }

  function getIndicatorClass(provider: ProviderStatus): string {
    if (!provider.authenticated || !provider.usage) return '';
    const maxUsage = Math.max(provider.usage.sessionUsed, provider.usage.weeklyUsed);
    if (maxUsage >= 90) return 'danger';
    if (maxUsage >= 75) return 'warning';
    return '';
  }

  const enabledProviders = providers.filter(p => p.enabled);
  const activeProvider = providers.find(p => p.name === activeTab);

  if (loading) {
    return (
      <div className="popup">
        <div className="not-connected">
          <div className="not-connected-text">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="popup">
      {/* Header with close button */}
      <div className="popup-header">
        <span className="popup-title">Lumex</span>
        <button className="close-button" onClick={() => window.api.quitApp()} title="Close">
          &times;
        </button>
      </div>

      {/* Provider Tabs */}
      <div className="tabs">
        {enabledProviders.map(provider => (
          <div
            key={provider.name}
            className={`tab ${activeTab === provider.name ? 'active' : ''}`}
            onClick={() => setActiveTab(provider.name)}
          >
            <div className="tab-icon">{providerConfig[provider.name]?.icon || '?'}</div>
            <div className="tab-label">{providerConfig[provider.name]?.label || provider.displayName}</div>
            {provider.authenticated && provider.usage && (
              <div className="tab-indicator">
                <div
                  className={`tab-indicator-fill ${getIndicatorClass(provider)}`}
                  style={{ width: `${Math.max(provider.usage.sessionUsed, provider.usage.weeklyUsed)}%` }}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Active Provider Content */}
      {activeProvider && (
        <div className="provider-content">
          {!activeProvider.authenticated ? (
            <div className="not-connected">
              <div className="not-connected-icon">🔒</div>
              <div className="not-connected-title">Not Connected</div>
              <div className="not-connected-text">
                Connect to {activeProvider.displayName} to see your usage
              </div>
              <button
                className="connect-button"
                onClick={() => handleConnect(activeProvider.name)}
              >
                Connect
              </button>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="provider-header">
                <div>
                  <div className="provider-name">{activeProvider.displayName}</div>
                  <div className="provider-updated">
                    Updated {activeProvider.usage?.lastUpdated ? 'just now' : 'never'}
                  </div>
                </div>
                <div className="provider-plan">Max</div>
              </div>

              {/* Session Usage */}
              <div className="usage-section">
                <div className="usage-label">Session</div>
                <div className="progress-bar">
                  <div
                    className={`progress-fill ${getProgressColor(activeProvider.usage?.sessionUsed || 0)}`}
                    style={{ width: `${activeProvider.usage?.sessionUsed || 0}%` }}
                  />
                </div>
                <div className="usage-details">
                  <span className="usage-percent">
                    {Math.round(activeProvider.usage?.sessionUsed || 0)}% used
                  </span>
                  <span className="usage-reset">
                    Resets in {formatResetTime(activeProvider.usage?.sessionResetTime)}
                  </span>
                </div>
              </div>

              {/* Weekly Usage */}
              <div className="usage-section">
                <div className="usage-label">Weekly</div>
                <div className="progress-bar">
                  <div
                    className={`progress-fill ${getProgressColor(activeProvider.usage?.weeklyUsed || 0)}`}
                    style={{ width: `${activeProvider.usage?.weeklyUsed || 0}%` }}
                  />
                </div>
                <div className="usage-details">
                  <span className="usage-percent">
                    {Math.round(activeProvider.usage?.weeklyUsed || 0)}% used
                  </span>
                  <span className="usage-reset">
                    Resets in {formatResetTime(activeProvider.usage?.weeklyResetTime)}
                  </span>
                </div>
              </div>

              {/* Sonnet Usage (Claude specific) */}
              {activeProvider.name === 'claude' && activeProvider.usage?.sonnetUsed !== undefined && (
                <div className="usage-section">
                  <div className="usage-label">Sonnet</div>
                  <div className="progress-bar">
                    <div
                      className={`progress-fill ${getProgressColor(activeProvider.usage.sonnetUsed)}`}
                      style={{ width: `${activeProvider.usage.sonnetUsed}%` }}
                    />
                  </div>
                  <div className="usage-details">
                    <span className="usage-percent">
                      {Math.round(activeProvider.usage.sonnetUsed)}% used
                    </span>
                    {(activeProvider.usage as any).sonnetResetTime && (
                      <span className="usage-reset">
                        Resets in {formatResetTime((activeProvider.usage as any).sonnetResetTime)}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Extra Usage - only show if data available */}
              {(activeProvider.usage as ExtendedUsage)?.extraUsage && (
                <div className="extra-usage">
                  <div className="extra-usage-header">Extra usage</div>
                  <div className="progress-bar">
                    <div
                      className={`progress-fill ${getProgressColor(
                        ((activeProvider.usage as ExtendedUsage).extraUsage!.used /
                         (activeProvider.usage as ExtendedUsage).extraUsage!.limit) * 100
                      )}`}
                      style={{
                        width: `${((activeProvider.usage as ExtendedUsage).extraUsage!.used /
                                  (activeProvider.usage as ExtendedUsage).extraUsage!.limit) * 100}%`
                      }}
                    />
                  </div>
                  <div className="extra-usage-row">
                    <span className="extra-usage-amount">
                      This month: $ {(activeProvider.usage as ExtendedUsage).extraUsage!.used.toFixed(2)} / $ {(activeProvider.usage as ExtendedUsage).extraUsage!.limit.toFixed(2)}
                    </span>
                    <span className="extra-usage-percent">
                      {Math.round(((activeProvider.usage as ExtendedUsage).extraUsage!.used /
                                   (activeProvider.usage as ExtendedUsage).extraUsage!.limit) * 100)}% used
                    </span>
                  </div>
                </div>
              )}

              {/* Cost Section - only show if data available */}
              {(activeProvider.usage as ExtendedUsage)?.cost && (
                <div className="cost-section">
                  <div className="cost-header">
                    <span className="cost-label">Cost</span>
                    <span className="cost-expand">›</span>
                  </div>
                  <div className="cost-row">
                    <span>Today:</span>
                    <span className="cost-value">
                      $ {(activeProvider.usage as ExtendedUsage).cost!.today.toFixed(2)} · {formatTokens((activeProvider.usage as ExtendedUsage).cost!.todayTokens)}
                    </span>
                  </div>
                  <div className="cost-row">
                    <span>Last 30 days:</span>
                    <span className="cost-value">
                      $ {(activeProvider.usage as ExtendedUsage).cost!.month.toFixed(2)} · {formatTokens((activeProvider.usage as ExtendedUsage).cost!.monthTokens)}
                    </span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}


      {/* Footer */}
      <div className="footer-links">
        <div className="footer-link" onClick={openSettings}>Settings...</div>
        <div className="footer-link">About Lumex</div>
        <div className="footer-link" onClick={() => window.api.quitApp()}>Quit</div>
      </div>

      {/* API Key Modal */}
      {showApiKeyModal && (
        <ApiKeyModal
          providerName={apiKeyModalProvider}
          onClose={() => setShowApiKeyModal(false)}
          onSave={handleSaveApiKey}
        />
      )}
    </div>
  );
}

const container = document.getElementById('popup-root');
if (container) {
  const root = createRoot(container);
  root.render(<Popup />);
}
