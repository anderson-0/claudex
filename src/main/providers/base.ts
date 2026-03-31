import { ProviderName, ProviderStatus, UsageData } from '../../shared/types';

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

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  getStatus(): ProviderStatus {
    return {
      name: this.name,
      displayName: this.displayName,
      enabled: this.enabled,
      authenticated: this.authenticated,
      usage: this.usage,
      error: this.error,
    };
  }

  async refresh(): Promise<ProviderStatus> {
    if (!this.enabled) {
      return this.getStatus();
    }

    try {
      // Check if still authenticated
      this.authenticated = await this.checkAuthentication();

      if (!this.authenticated) {
        this.error = 'Not authenticated';
        this.usage = undefined;
        return this.getStatus();
      }

      // Fetch usage data
      const usage = await this.fetchUsage();
      if (usage) {
        this.usage = usage;
        this.error = undefined;
      }
    } catch (err) {
      this.error = err instanceof Error ? err.message : 'Unknown error';
    }

    return this.getStatus();
  }

  protected formatResetTime(date: Date): string {
    const now = new Date();
    const diff = date.getTime() - now.getTime();

    if (diff <= 0) return 'now';

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 24) {
      const days = Math.floor(hours / 24);
      return `${days}d ${hours % 24}h`;
    } else if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else {
      return `${minutes}m`;
    }
  }
}
