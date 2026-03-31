import { BaseProvider } from './base';
import { ProviderName, UsageData } from '../../shared/types';
import { net } from 'electron';
import { execSync } from 'child_process';
import * as os from 'os';

interface ClaudeOAuthUsageResponse {
  five_hour: {
    utilization: number;
    resets_at: string;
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

interface ClaudeCredentials {
  claudeAiOauth?: {
    accessToken: string;
    refreshToken?: string;
    expiresAt?: string;
  };
}

export class ClaudeProvider extends BaseProvider {
  readonly name: ProviderName = 'claude';
  readonly displayName = 'Claude';

  private accessToken: string | null = null;

  async checkAuthentication(): Promise<boolean> {
    // Try to get OAuth token from macOS Keychain
    const token = this.getOAuthToken();
    if (token) {
      this.accessToken = token;
      return true;
    }

    // Fallback: check if claude CLI exists (user might need to run setup-token)
    try {
      execSync('which claude', { encoding: 'utf8', stdio: 'pipe' });
      return true;
    } catch {
      return false;
    }
  }

  private getOAuthToken(): string | null {
    if (process.platform === 'darwin') {
      return this.getMacOSToken();
    } else if (process.platform === 'linux') {
      return this.getLinuxToken();
    } else if (process.platform === 'win32') {
      return this.getWindowsToken();
    }
    return null;
  }

  private getMacOSToken(): string | null {
    try {
      // Get the current user
      const username = os.userInfo().username;

      // Try to get credentials from keychain
      const result = execSync(
        `security find-generic-password -s "Claude Code-credentials" -a "${username}" -w`,
        { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
      ).trim();

      if (result) {
        const credentials: ClaudeCredentials = JSON.parse(result);
        if (credentials.claudeAiOauth?.accessToken) {
          return credentials.claudeAiOauth.accessToken;
        }
      }
    } catch (error) {
      console.log('Failed to get Claude token from macOS Keychain:', error);
    }
    return null;
  }

  private getLinuxToken(): string | null {
    // On Linux, Claude Code might use libsecret or a file-based store
    try {
      const result = execSync(
        'secret-tool lookup service "Claude Code-credentials"',
        { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
      ).trim();

      if (result) {
        const credentials: ClaudeCredentials = JSON.parse(result);
        if (credentials.claudeAiOauth?.accessToken) {
          return credentials.claudeAiOauth.accessToken;
        }
      }
    } catch {
      // Fall through
    }
    return null;
  }

  private getWindowsToken(): string | null {
    // On Windows, credentials might be in Credential Manager
    // This would need to use a native module or powershell
    try {
      const result = execSync(
        'powershell -Command "[System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String((Get-StoredCredential -Target \'Claude Code-credentials\' -AsCredentialObject).Password))"',
        { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
      ).trim();

      if (result) {
        const credentials: ClaudeCredentials = JSON.parse(result);
        if (credentials.claudeAiOauth?.accessToken) {
          return credentials.claudeAiOauth.accessToken;
        }
      }
    } catch {
      // Fall through
    }
    return null;
  }

  async authenticate(): Promise<boolean> {
    return this.checkAuthentication();
  }

  // Clear cached token to allow switching accounts
  clearToken(): void {
    this.accessToken = null;
  }

  async fetchUsage(): Promise<UsageData | null> {
    // Re-check for token in case it was refreshed
    if (!this.accessToken) {
      const token = this.getOAuthToken();
      if (token) {
        this.accessToken = token;
      }
    }

    if (this.accessToken) {
      const usage = await this.fetchFromOAuthAPI();
      if (usage) {
        return usage;
      }
    }

    return null;
  }

  private async fetchFromOAuthAPI(): Promise<UsageData | null> {
    return new Promise((resolve) => {
      const url = 'https://api.anthropic.com/api/oauth/usage';

      const request = net.request({
        method: 'GET',
        url,
      });

      request.setHeader('Authorization', `Bearer ${this.accessToken}`);
      request.setHeader('anthropic-beta', 'oauth-2025-04-20');
      request.setHeader('Accept', 'application/json');
      request.setHeader('User-Agent', 'Lumex/1.0.0');

      let data = '';

      request.on('response', (response) => {
        response.on('data', (chunk) => {
          data += chunk.toString();
        });

        response.on('end', () => {
          if (response.statusCode === 200) {
            try {
              const parsed = JSON.parse(data) as ClaudeOAuthUsageResponse;
              resolve(this.parseOAuthUsage(parsed));
            } catch (error) {
              console.error('Failed to parse Claude OAuth usage response:', error);
              resolve(null);
            }
          } else {
            console.log(`Claude OAuth API returned ${response.statusCode}: ${data}`);
            // If unauthorized, clear the token so we'll try to refresh it
            if (response.statusCode === 401) {
              this.accessToken = null;
            }
            resolve(null);
          }
        });
      });

      request.on('error', (error) => {
        console.error('Claude OAuth API request error:', error);
        resolve(null);
      });

      request.end();
    });
  }

  private parseOAuthUsage(data: ClaudeOAuthUsageResponse): UsageData {
    const now = new Date();

    // API returns utilization already as percentage (0-100)
    const sessionUsed = data.five_hour?.utilization || 0;
    const weeklyUsed = data.seven_day?.utilization || 0;
    const sonnetUsed = data.seven_day_sonnet?.utilization;

    return {
      sessionUsed,
      sessionLimit: 100,
      sessionResetTime: data.five_hour?.resets_at ? new Date(data.five_hour.resets_at) : undefined,
      weeklyUsed,
      weeklyLimit: 100,
      weeklyResetTime: data.seven_day?.resets_at ? new Date(data.seven_day.resets_at) : undefined,
      sonnetUsed,
      sonnetResetTime: data.seven_day_sonnet?.resets_at ? new Date(data.seven_day_sonnet.resets_at) : undefined,
      lastUpdated: now,
    };
  }
}
