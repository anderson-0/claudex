import { BaseProvider } from './base';
import { ProviderName, UsageData } from '../../shared/types';
import { cookieReader } from '../utils/cookies';
import { net } from 'electron';

interface CursorUsageSummary {
  // Plan usage in cents
  planUsage?: {
    used: number;
    limit: number;
  };
  // Or total percent used directly
  totalPercentUsed?: number;
  // Billing cycle
  billingPeriod?: {
    start: string;
    end: string;
  };
  // On-demand usage
  onDemand?: {
    used: number;
    limit: number;
  };
}

interface CursorUserInfo {
  id: string;
  email: string;
}

interface CursorLegacyUsage {
  used: number;
  limit: number;
}

// API Key usage response
interface CursorApiKeyUsage {
  numRequests?: number;
  numTokens?: number;
  maxBudget?: number;
  usage?: number;
}

export class CursorProvider extends BaseProvider {
  readonly name: ProviderName = 'cursor';
  readonly displayName = 'Cursor';

  private cookieHeader: string | null = null;
  private userId: string | null = null;
  private apiKey: string | null = null;

  setApiKey(apiKey: string | null) {
    this.apiKey = apiKey;
  }

  getApiKey(): string | null {
    return this.apiKey;
  }

  async checkAuthentication(): Promise<boolean> {
    // First check if we have an API key
    if (this.apiKey) {
      return true;
    }

    // Fall back to cookie-based auth
    const cookieNames = [
      'WorkosCursorSessionToken',
      '__Secure-next-auth.session-token',
      'next-auth.session-token',
    ];

    // Try to get all cookies for cursor.com
    const allCookies = await cookieReader.getCookies('cursor.com');

    if (allCookies.length > 0) {
      // Look for the session token
      const sessionCookie = allCookies.find(c => cookieNames.includes(c.name));
      if (sessionCookie && sessionCookie.value) {
        // Decode URL-encoded characters (e.g., %3A -> :)
        let value = sessionCookie.value;
        try {
          value = decodeURIComponent(value);
        } catch {
          // If decoding fails, use original value
        }

        if (value) {
          this.cookieHeader = `${sessionCookie.name}=${value}`;
          return true;
        }
      }
    }

    return false;
  }

  private sanitizeCookieValue(value: string): string {
    // Remove any characters that aren't valid in HTTP headers
    return value.replace(/[^\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]/g, '');
  }

  async authenticate(): Promise<boolean> {
    return this.checkAuthentication();
  }

  async fetchUsage(): Promise<UsageData | null> {
    const authenticated = await this.checkAuthentication();
    if (!authenticated) {
      return null;
    }

    try {
      // If we have an API key, use the API key endpoints
      if (this.apiKey) {
        const usage = await this.fetchApiKeyUsage();
        if (usage) {
          return usage;
        }
      }

      // Fall back to cookie-based endpoints
      if (this.cookieHeader) {
        // First try the new usage-summary endpoint
        const summary = await this.fetchUsageSummary();
        if (summary) {
          return this.parseUsageSummary(summary);
        }

        // Fall back to legacy usage endpoint if we have a user ID
        if (!this.userId) {
          const userInfo = await this.fetchUserInfo();
          if (userInfo) {
            this.userId = userInfo.id;
          }
        }

        if (this.userId) {
          const legacyUsage = await this.fetchLegacyUsage(this.userId);
          if (legacyUsage) {
            return this.parseLegacyUsage(legacyUsage);
          }
        }
      }
    } catch (error) {
      console.error('Cursor fetchUsage error:', error);
    }

    // Return a placeholder showing we're connected but can't fetch usage
    return {
      sessionUsed: 0,
      sessionLimit: 100,
      weeklyUsed: 0,
      weeklyLimit: 100,
      lastUpdated: new Date(),
    };
  }

  private async fetchUsageSummary(): Promise<CursorUsageSummary | null> {
    return this.fetchCursorAPI('/api/usage-summary');
  }

  private async fetchUserInfo(): Promise<CursorUserInfo | null> {
    return this.fetchCursorAPI('/api/auth/me');
  }

  private async fetchLegacyUsage(userId: string): Promise<CursorLegacyUsage | null> {
    return this.fetchCursorAPI(`/api/usage?user=${userId}`);
  }

  private async fetchApiKeyUsage(): Promise<UsageData | null> {
    if (!this.apiKey) return null;

    return new Promise((resolve) => {
      // Try the usage-summary endpoint with API key auth
      const url = 'https://www.cursor.com/api/usage-summary';

      const request = net.request({
        method: 'GET',
        url,
      });

      // Use Basic Auth with API key
      const authHeader = Buffer.from(`${this.apiKey}:`).toString('base64');
      request.setHeader('Authorization', `Basic ${authHeader}`);
      request.setHeader('Accept', 'application/json');
      request.setHeader('User-Agent', 'Lumex/1.0.0');

      let data = '';

      request.on('response', (response) => {
        response.on('data', (chunk) => {
          data += chunk.toString();
        });

        response.on('end', () => {
          console.log(`Cursor API key response: ${response.statusCode} - ${data.slice(0, 200)}`);

          if (response.statusCode === 200) {
            try {
              const parsed = JSON.parse(data);
              resolve(this.parseUsageSummary(parsed));
            } catch (error) {
              console.error('Failed to parse Cursor API response:', error);
              resolve(null);
            }
          } else if (response.statusCode === 401) {
            console.log('Cursor API key unauthorized - invalid key');
            this.error = 'Invalid API key';
            resolve(null);
          } else {
            console.log(`Cursor API key request failed: ${response.statusCode}`);
            resolve(null);
          }
        });
      });

      request.on('error', (error) => {
        console.error('Cursor API key request error:', error);
        resolve(null);
      });

      request.end();
    });
  }

  private async fetchCursorAPI<T>(endpoint: string): Promise<T | null> {
    return new Promise((resolve) => {
      const url = `https://www.cursor.com${endpoint}`;

      const request = net.request({
        method: 'GET',
        url,
      });

      if (this.cookieHeader) {
        request.setHeader('Cookie', this.cookieHeader);
      }
      request.setHeader('Accept', 'application/json');
      request.setHeader('User-Agent', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36');

      let data = '';

      request.on('response', (response) => {
        response.on('data', (chunk) => {
          data += chunk.toString();
        });

        response.on('end', () => {
          if (response.statusCode === 200) {
            try {
              resolve(JSON.parse(data) as T);
            } catch {
              resolve(null);
            }
          } else {
            resolve(null);
          }
        });
      });

      request.on('error', () => {
        resolve(null);
      });

      request.end();
    });
  }

  private parseUsageSummary(summary: CursorUsageSummary): UsageData {
    const now = new Date();

    let percentUsed = 0;
    let used = 0;
    let limit = 100;

    // Check if we have total percent directly
    if (summary.totalPercentUsed !== undefined) {
      percentUsed = summary.totalPercentUsed;
    }
    // Or calculate from plan usage (values are in cents)
    else if (summary.planUsage) {
      used = summary.planUsage.used / 100; // Convert cents to dollars
      limit = summary.planUsage.limit / 100;
      percentUsed = limit > 0 ? (used / limit) * 100 : 0;
    }

    // Calculate reset time from billing period
    let resetTime: Date | undefined;
    if (summary.billingPeriod?.end) {
      resetTime = new Date(summary.billingPeriod.end);
    } else {
      // Default to end of month
      resetTime = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    }

    return {
      sessionUsed: percentUsed,
      sessionLimit: 100,
      sessionResetTime: resetTime,
      weeklyUsed: percentUsed, // Cursor uses monthly billing, show same for both
      weeklyLimit: 100,
      weeklyResetTime: resetTime,
      lastUpdated: now,
    };
  }

  private parseLegacyUsage(usage: CursorLegacyUsage): UsageData {
    const now = new Date();

    const percentUsed = usage.limit > 0 ? (usage.used / usage.limit) * 100 : 0;
    const resetTime = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    return {
      sessionUsed: percentUsed,
      sessionLimit: usage.limit,
      sessionResetTime: resetTime,
      weeklyUsed: percentUsed,
      weeklyLimit: usage.limit,
      weeklyResetTime: resetTime,
      lastUpdated: now,
    };
  }
}
