import Store from 'electron-store';
import { AppSettings, ProviderName, ProviderStatus } from '../../shared/types';
import { BaseProvider } from './base';
import { ClaudeProvider } from './claude';
import { CursorProvider } from './cursor';
import { CopilotProvider } from './copilot';
import { CodexProvider } from './codex';
import { GeminiProvider } from './gemini';

export class ProviderManager {
  private providers: Map<ProviderName, BaseProvider> = new Map();
  private store: Store<AppSettings>;

  constructor(store: Store<AppSettings>) {
    this.store = store;
    this.initializeProviders();
  }

  private initializeProviders() {
    // Create all provider instances
    const allProviders: BaseProvider[] = [
      new ClaudeProvider(),
      new CursorProvider(),
      new CopilotProvider(),
      new CodexProvider(),
      new GeminiProvider(),
      // Add more providers here as they're implemented
    ];

    // Register providers and apply settings
    for (const provider of allProviders) {
      this.providers.set(provider.name, provider);

      const settings = this.store.get('providers')[provider.name];
      if (settings) {
        provider.setEnabled(settings.enabled);

        // Apply API keys for providers that support them
        if (settings.apiKey) {
          if (provider.name === 'cursor') {
            (provider as CursorProvider).setApiKey(settings.apiKey);
          } else if (provider.name === 'codex') {
            (provider as CodexProvider).setApiKey(settings.apiKey);
          } else if (provider.name === 'gemini') {
            (provider as GeminiProvider).setApiKey(settings.apiKey);
          }
        }
      }
    }
  }

  // Get a specific provider by name
  getProvider(name: ProviderName): BaseProvider | undefined {
    return this.providers.get(name);
  }

  updateSettings(settings: AppSettings) {
    for (const [name, providerSettings] of Object.entries(settings.providers)) {
      const provider = this.providers.get(name as ProviderName);
      if (provider) {
        provider.setEnabled(providerSettings.enabled);

        // Update API keys for providers that support them
        if (providerSettings.apiKey !== undefined) {
          if (name === 'cursor') {
            (provider as CursorProvider).setApiKey(providerSettings.apiKey || null);
          } else if (name === 'codex') {
            (provider as CodexProvider).setApiKey(providerSettings.apiKey || null);
          } else if (name === 'gemini') {
            (provider as GeminiProvider).setApiKey(providerSettings.apiKey || null);
          }
        }
      }
    }
  }

  // Set Cursor API key specifically
  setCursorApiKey(apiKey: string | null): boolean {
    const cursorProvider = this.providers.get('cursor') as CursorProvider | undefined;
    if (cursorProvider) {
      cursorProvider.setApiKey(apiKey);

      // Also persist to store
      const providers = this.store.get('providers');
      providers.cursor.apiKey = apiKey || undefined;
      this.store.set('providers', providers);

      return true;
    }
    return false;
  }

  // Get Cursor API key
  getCursorApiKey(): string | null {
    const cursorProvider = this.providers.get('cursor') as CursorProvider | undefined;
    return cursorProvider?.getApiKey() ?? null;
  }

  // Set API key for any provider that supports it
  setProviderApiKey(name: ProviderName, apiKey: string | null): boolean {
    const provider = this.providers.get(name);
    if (!provider) return false;

    if (name === 'cursor') {
      (provider as CursorProvider).setApiKey(apiKey);
    } else if (name === 'codex') {
      (provider as CodexProvider).setApiKey(apiKey);
    } else if (name === 'gemini') {
      (provider as GeminiProvider).setApiKey(apiKey);
    } else {
      return false; // Provider doesn't support API keys
    }

    // Persist to store
    const providers = this.store.get('providers');
    providers[name].apiKey = apiKey || undefined;
    this.store.set('providers', providers);

    return true;
  }

  // Get API key for any provider that supports it
  getProviderApiKey(name: ProviderName): string | null {
    const provider = this.providers.get(name);
    if (!provider) return null;

    if (name === 'cursor') {
      return (provider as CursorProvider).getApiKey();
    } else if (name === 'codex') {
      return (provider as CodexProvider).getApiKey();
    } else if (name === 'gemini') {
      return (provider as GeminiProvider).getApiKey();
    }

    return null;
  }

  getAll(): ProviderStatus[] {
    return Array.from(this.providers.values()).map(p => p.getStatus());
  }

  get(name: ProviderName): ProviderStatus | null {
    return this.providers.get(name)?.getStatus() ?? null;
  }

  async refresh(name: ProviderName): Promise<ProviderStatus | null> {
    const provider = this.providers.get(name);
    if (!provider) return null;

    return await provider.refresh();
  }

  async refreshAll(): Promise<ProviderStatus[]> {
    const results: ProviderStatus[] = [];

    // Refresh all enabled providers in parallel
    const enabledProviders = Array.from(this.providers.values()).filter(
      p => p.getStatus().enabled
    );

    const refreshPromises = enabledProviders.map(async provider => {
      try {
        return await provider.refresh();
      } catch (error) {
        console.error(`Error refreshing ${provider.name}:`, error);
        return provider.getStatus();
      }
    });

    const refreshedStatuses = await Promise.all(refreshPromises);
    results.push(...refreshedStatuses);

    // Add disabled providers to results
    for (const provider of this.providers.values()) {
      if (!provider.getStatus().enabled) {
        results.push(provider.getStatus());
      }
    }

    return results;
  }

  async authenticate(name: ProviderName): Promise<boolean> {
    const provider = this.providers.get(name);
    if (!provider) return false;

    return await provider.authenticate();
  }

  // Switch Claude account by clearing the cached token and re-authenticating
  async switchClaudeAccount(): Promise<boolean> {
    const claudeProvider = this.providers.get('claude') as ClaudeProvider | undefined;
    if (!claudeProvider) return false;

    // Clear the cached token
    claudeProvider.clearToken();

    // Trigger re-authentication (this will open the browser for OAuth)
    return await claudeProvider.authenticate();
  }
}
