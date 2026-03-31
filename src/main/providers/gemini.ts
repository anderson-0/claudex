import { BaseProvider } from './base';
import { ProviderName, UsageData } from '../../shared/types';
import { net } from 'electron';

/**
 * Google Gemini Provider
 *
 * Authentication: API Key from Google AI Studio
 * Usage tracking: Google doesn't provide a direct usage API for Gemini API
 * We can track requests locally or use the models endpoint to verify auth
 *
 * For Gemini Advanced (Google One AI Premium), usage limits are enforced
 * server-side but not exposed via API.
 */

interface GeminiModel {
  name: string;
  version: string;
  displayName: string;
  description: string;
  inputTokenLimit: number;
  outputTokenLimit: number;
  supportedGenerationMethods: string[];
}

interface GeminiModelsResponse {
  models: GeminiModel[];
}

export class GeminiProvider extends BaseProvider {
  readonly name: ProviderName = 'gemini';
  readonly displayName = 'Gemini';

  private apiKey: string | null = null;

  // Track usage locally since Gemini doesn't expose usage API
  private localUsage = {
    todayRequests: 0,
    weekRequests: 0,
    lastResetDay: new Date().toDateString(),
    lastResetWeek: this.getWeekNumber(new Date()),
  };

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

    // Verify the API key by listing models
    return new Promise((resolve) => {
      const request = net.request({
        method: 'GET',
        url: `https://generativelanguage.googleapis.com/v1beta/models?key=${this.apiKey}`,
      });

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

    // Check if we need to reset counters
    this.checkAndResetCounters();

    const now = new Date();

    // Gemini API has rate limits:
    // - Free tier: 60 requests per minute, 1500 requests per day
    // - Paid tier: Higher limits based on quota
    //
    // Since Google doesn't expose usage stats, we provide estimates
    // based on known rate limits for the free tier

    const dailyLimit = 1500; // Free tier daily limit
    const weeklyLimit = dailyLimit * 7;

    // Calculate percentages based on local tracking
    const sessionUsed = Math.min(100, (this.localUsage.todayRequests / dailyLimit) * 100);
    const weeklyUsed = Math.min(100, (this.localUsage.weekRequests / weeklyLimit) * 100);

    return {
      sessionUsed,
      sessionLimit: 100,
      sessionResetTime: this.getEndOfDay(),
      weeklyUsed,
      weeklyLimit: 100,
      weeklyResetTime: this.getEndOfWeek(),
      lastUpdated: now,
    };
  }

  // Call this method to increment usage when making Gemini requests
  incrementUsage() {
    this.checkAndResetCounters();
    this.localUsage.todayRequests++;
    this.localUsage.weekRequests++;
  }

  private checkAndResetCounters() {
    const now = new Date();
    const today = now.toDateString();
    const currentWeek = this.getWeekNumber(now);

    // Reset daily counter
    if (this.localUsage.lastResetDay !== today) {
      this.localUsage.todayRequests = 0;
      this.localUsage.lastResetDay = today;
    }

    // Reset weekly counter
    if (this.localUsage.lastResetWeek !== currentWeek) {
      this.localUsage.weekRequests = 0;
      this.localUsage.lastResetWeek = currentWeek;
    }
  }

  private getWeekNumber(date: Date): number {
    const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
    const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000;
    return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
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
