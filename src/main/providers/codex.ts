import { BaseProvider } from './base';
import { ProviderName, UsageData } from '../../shared/types';
import { net } from 'electron';

/**
 * OpenAI Codex / ChatGPT Provider
 *
 * Authentication: API Key
 * Usage API: https://api.openai.com/v1/organization/usage
 *
 * Note: OpenAI's usage API provides billing/token usage, not rate limits.
 * For ChatGPT Plus/Pro users, there are usage caps that aren't exposed via API.
 * This provider tracks API usage for developers using OpenAI API directly.
 */

interface OpenAIUsageResponse {
  object: string;
  data: Array<{
    aggregation_timestamp: number;
    n_requests: number;
    operation: string;
    snapshot_id: string;
    n_context_tokens_total: number;
    n_generated_tokens_total: number;
  }>;
  ft_data: unknown[];
  dalle_api_data: unknown[];
  whisper_api_data: unknown[];
  tts_api_data: unknown[];
  assistant_code_interpreter_data: unknown[];
  retrieval_storage_data: unknown[];
}

interface OpenAISubscriptionResponse {
  object: string;
  has_payment_method: boolean;
  canceled: boolean;
  canceled_at: string | null;
  delinquent: boolean | null;
  access_until: number;
  soft_limit: number;
  hard_limit: number;
  system_hard_limit: number;
  soft_limit_usd: number;
  hard_limit_usd: number;
  system_hard_limit_usd: number;
  plan: {
    title: string;
    id: string;
  };
  account_name: string;
  po_number: string | null;
  billing_email: string | null;
  tax_ids: unknown[];
  billing_address: unknown;
  business_address: unknown;
}

export class CodexProvider extends BaseProvider {
  readonly name: ProviderName = 'codex';
  readonly displayName = 'OpenAI';

  private apiKey: string | null = null;

  setApiKey(apiKey: string | null) {
    this.apiKey = apiKey;
  }

  getApiKey(): string | null {
    return this.apiKey;
  }

  async checkAuthentication(): Promise<boolean> {
    if (!this.apiKey) {
      return false;
    }

    // Verify the API key by making a simple request
    return new Promise((resolve) => {
      const request = net.request({
        method: 'GET',
        url: 'https://api.openai.com/v1/models',
      });

      request.setHeader('Authorization', `Bearer ${this.apiKey}`);
      request.setHeader('Content-Type', 'application/json');

      request.on('response', (response) => {
        resolve(response.statusCode === 200);
      });

      request.on('error', () => {
        resolve(false);
      });

      request.end();
    });
  }

  async authenticate(): Promise<boolean> {
    // Authentication is done via API key set externally
    return this.checkAuthentication();
  }

  async fetchUsage(): Promise<UsageData | null> {
    if (!this.apiKey) {
      return null;
    }

    try {
      // Fetch subscription/limits info
      const subscription = await this.fetchSubscription();

      // Fetch recent usage
      const usage = await this.fetchDailyUsage();

      if (!subscription && !usage) {
        return null;
      }

      const now = new Date();

      // Calculate usage based on hard limit
      let sessionUsed = 0;
      let weeklyUsed = 0;

      if (subscription && usage) {
        // Calculate daily usage as percentage of daily limit (hard_limit / 30 approx)
        const dailyLimit = subscription.hard_limit_usd / 30;
        const todayUsage = usage.todayTokens / 1000 * 0.002; // Rough estimate: $0.002 per 1K tokens
        sessionUsed = Math.min(100, (todayUsage / dailyLimit) * 100);

        // Weekly is usage / (hard_limit * 7/30)
        const weeklyLimit = subscription.hard_limit_usd * (7 / 30);
        const weekUsage = usage.weekTokens / 1000 * 0.002;
        weeklyUsed = Math.min(100, (weekUsage / weeklyLimit) * 100);
      }

      return {
        sessionUsed,
        sessionLimit: 100,
        sessionResetTime: this.getEndOfDay(),
        weeklyUsed,
        weeklyLimit: 100,
        weeklyResetTime: this.getEndOfWeek(),
        creditsUsed: subscription?.hard_limit_usd ? subscription.hard_limit_usd - (subscription.soft_limit_usd || 0) : undefined,
        creditsTotal: subscription?.hard_limit_usd,
        lastUpdated: now,
      };
    } catch (error) {
      console.error('Failed to fetch OpenAI usage:', error);
      return null;
    }
  }

  private async fetchSubscription(): Promise<OpenAISubscriptionResponse | null> {
    return new Promise((resolve) => {
      const request = net.request({
        method: 'GET',
        url: 'https://api.openai.com/v1/dashboard/billing/subscription',
      });

      request.setHeader('Authorization', `Bearer ${this.apiKey}`);
      request.setHeader('Content-Type', 'application/json');

      let data = '';

      request.on('response', (response) => {
        response.on('data', (chunk) => {
          data += chunk.toString();
        });

        response.on('end', () => {
          if (response.statusCode === 200) {
            try {
              resolve(JSON.parse(data));
            } catch {
              resolve(null);
            }
          } else {
            console.log(`OpenAI subscription API returned ${response.statusCode}`);
            resolve(null);
          }
        });
      });

      request.on('error', (error) => {
        console.error('OpenAI subscription request error:', error);
        resolve(null);
      });

      request.end();
    });
  }

  private async fetchDailyUsage(): Promise<{ todayTokens: number; weekTokens: number } | null> {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfDay);
    startOfWeek.setDate(startOfWeek.getDate() - 7);

    return new Promise((resolve) => {
      const startDate = startOfWeek.toISOString().split('T')[0];
      const endDate = now.toISOString().split('T')[0];

      const request = net.request({
        method: 'GET',
        url: `https://api.openai.com/v1/dashboard/billing/usage?start_date=${startDate}&end_date=${endDate}`,
      });

      request.setHeader('Authorization', `Bearer ${this.apiKey}`);
      request.setHeader('Content-Type', 'application/json');

      let data = '';

      request.on('response', (response) => {
        response.on('data', (chunk) => {
          data += chunk.toString();
        });

        response.on('end', () => {
          if (response.statusCode === 200) {
            try {
              const parsed = JSON.parse(data);
              // Sum up token usage
              let todayTokens = 0;
              let weekTokens = 0;

              if (parsed.daily_costs) {
                for (const day of parsed.daily_costs) {
                  const dayDate = new Date(day.timestamp * 1000);
                  const tokens = day.line_items?.reduce((sum: number, item: { cost: number }) => sum + (item.cost || 0), 0) || 0;

                  if (dayDate >= startOfDay) {
                    todayTokens += tokens;
                  }
                  weekTokens += tokens;
                }
              }

              resolve({ todayTokens, weekTokens });
            } catch {
              resolve(null);
            }
          } else {
            console.log(`OpenAI usage API returned ${response.statusCode}`);
            resolve(null);
          }
        });
      });

      request.on('error', (error) => {
        console.error('OpenAI usage request error:', error);
        resolve(null);
      });

      request.end();
    });
  }

  private getEndOfDay(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  }

  private getEndOfWeek(): Date {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const daysUntilSunday = 7 - dayOfWeek;
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilSunday);
  }
}
