import { BaseProvider } from './base';
import { ProviderName, UsageData } from '../../shared/types';
import { BrowserWindow } from 'electron';
import * as https from 'https';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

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

export class CopilotProvider extends BaseProvider {
  readonly name: ProviderName = 'copilot';
  readonly displayName = 'Copilot';

  private accessToken: string | null = null;

  async checkAuthentication(): Promise<boolean> {
    // Try to read GitHub Copilot token from VS Code settings or GitHub CLI
    const token = await this.findCopilotToken();
    if (token) {
      this.accessToken = token;
      return true;
    }
    return false;
  }

  async authenticate(): Promise<boolean> {
    // GitHub Device Flow authentication
    try {
      const deviceCode = await this.requestDeviceCode();
      if (!deviceCode) return false;

      // Open browser for user to authorize
      const { shell } = require('electron');
      shell.openExternal(deviceCode.verification_uri);

      // Poll for token
      const token = await this.pollForToken(deviceCode);
      if (token) {
        this.accessToken = token;
        await this.saveToken(token);
        return true;
      }
    } catch (error) {
      console.error('Copilot authentication error:', error);
    }
    return false;
  }

  async fetchUsage(): Promise<UsageData | null> {
    if (!this.accessToken) {
      return null;
    }

    try {
      const response = await this.fetchCopilotAPI();
      if (response) {
        return this.parseUsageResponse(response);
      }
    } catch (error) {
      console.error('Error fetching Copilot usage:', error);
    }

    return this.getDefaultUsage();
  }

  private async findCopilotToken(): Promise<string | null> {
    // Check VS Code settings
    const vscodePaths = this.getVSCodeConfigPaths();

    for (const configPath of vscodePaths) {
      try {
        if (fs.existsSync(configPath)) {
          const content = fs.readFileSync(configPath, 'utf8');
          const config = JSON.parse(content);

          // Look for GitHub token in various locations
          if (config['github.copilot']?.['oauth.token']) {
            return config['github.copilot']['oauth.token'];
          }
        }
      } catch {
        // Continue to next path
      }
    }

    // Check GitHub CLI config
    const ghConfigPath = path.join(os.homedir(), '.config', 'gh', 'hosts.yml');
    if (fs.existsSync(ghConfigPath)) {
      try {
        const content = fs.readFileSync(ghConfigPath, 'utf8');
        // Simple YAML parsing for oauth_token
        const match = content.match(/oauth_token:\s*(.+)/);
        if (match) {
          return match[1].trim();
        }
      } catch {
        // Ignore
      }
    }

    return null;
  }

  private getVSCodeConfigPaths(): string[] {
    const home = os.homedir();
    const paths: string[] = [];

    switch (process.platform) {
      case 'darwin':
        paths.push(
          path.join(home, 'Library/Application Support/Code/User/settings.json'),
          path.join(home, 'Library/Application Support/Code - Insiders/User/settings.json')
        );
        break;
      case 'win32':
        paths.push(
          path.join(home, 'AppData/Roaming/Code/User/settings.json'),
          path.join(home, 'AppData/Roaming/Code - Insiders/User/settings.json')
        );
        break;
      case 'linux':
        paths.push(
          path.join(home, '.config/Code/User/settings.json'),
          path.join(home, '.config/Code - Insiders/User/settings.json')
        );
        break;
    }

    return paths;
  }

  private async requestDeviceCode(): Promise<any> {
    return new Promise((resolve, reject) => {
      const postData = JSON.stringify({
        client_id: 'Iv1.b507a08c87ecfe98', // GitHub Copilot client ID
        scope: 'read:user',
      });

      const options = {
        hostname: 'github.com',
        path: '/login/device/code',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Content-Length': Buffer.byteLength(postData),
        },
      };

      const req = https.request(options, res => {
        let data = '';
        res.on('data', chunk => (data += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            resolve(null);
          }
        });
      });

      req.on('error', reject);
      req.write(postData);
      req.end();
    });
  }

  private async pollForToken(deviceCode: any): Promise<string | null> {
    const pollInterval = deviceCode.interval || 5;
    const expiresIn = deviceCode.expires_in || 900;
    const maxAttempts = Math.floor(expiresIn / pollInterval);

    for (let i = 0; i < maxAttempts; i++) {
      await new Promise(r => setTimeout(r, pollInterval * 1000));

      const result = await this.checkDeviceCode(deviceCode.device_code);
      if (result.access_token) {
        return result.access_token;
      }
      if (result.error && result.error !== 'authorization_pending') {
        break;
      }
    }

    return null;
  }

  private async checkDeviceCode(deviceCode: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const postData = JSON.stringify({
        client_id: 'Iv1.b507a08c87ecfe98',
        device_code: deviceCode,
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      });

      const options = {
        hostname: 'github.com',
        path: '/login/oauth/access_token',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Content-Length': Buffer.byteLength(postData),
        },
      };

      const req = https.request(options, res => {
        let data = '';
        res.on('data', chunk => (data += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            resolve({});
          }
        });
      });

      req.on('error', () => resolve({}));
      req.write(postData);
      req.end();
    });
  }

  private async saveToken(token: string): Promise<void> {
    // Save token securely - in production use keychain
    const configDir = path.join(os.homedir(), '.lumex');
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }

    const tokenPath = path.join(configDir, 'copilot_token');
    fs.writeFileSync(tokenPath, token, { mode: 0o600 });
  }

  private async fetchCopilotAPI(): Promise<CopilotUsageResponse | null> {
    return new Promise((resolve, reject) => {
      const options = {
        hostname: 'api.github.com',
        path: '/copilot/usage',
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'User-Agent': 'Lumex/1.0',
          Accept: 'application/json',
        },
      };

      const req = https.request(options, res => {
        let data = '';
        res.on('data', chunk => (data += chunk));
        res.on('end', () => {
          if (res.statusCode === 200) {
            try {
              resolve(JSON.parse(data));
            } catch {
              resolve(null);
            }
          } else {
            resolve(null);
          }
        });
      });

      req.on('error', reject);
      req.setTimeout(10000, () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });
      req.end();
    });
  }

  private parseUsageResponse(response: CopilotUsageResponse): UsageData {
    const now = new Date();

    // Calculate daily usage percentage
    const chatUsed = response.chat_usage?.chat_daily_used ?? 0;
    const chatLimit = response.chat_usage?.chat_daily_limit ?? 100;
    const chatPercent = chatLimit > 0 ? (chatUsed / chatLimit) * 100 : 0;

    // Premium chat is separate
    const premiumUsed = response.chat_usage?.premium_chat_daily_used ?? 0;
    const premiumLimit = response.chat_usage?.premium_chat_daily_limit ?? 50;
    const premiumPercent = premiumLimit > 0 ? (premiumUsed / premiumLimit) * 100 : 0;

    // Use the higher of the two for session display
    const sessionPercent = Math.max(chatPercent, premiumPercent);

    // Code completion usage
    const codeUsed = response.code_completion_usage?.daily_used ?? 0;
    const codeLimit = response.code_completion_usage?.daily_limit ?? 1000;
    const codePercent = codeLimit > 0 ? (codeUsed / codeLimit) * 100 : 0;

    return {
      sessionUsed: sessionPercent,
      sessionLimit: chatLimit,
      sessionResetTime: this.getNextDayReset(),
      weeklyUsed: codePercent,
      weeklyLimit: codeLimit,
      weeklyResetTime: this.getNextDayReset(),
      lastUpdated: now,
    };
  }

  private getDefaultUsage(): UsageData {
    return {
      sessionUsed: 0,
      sessionLimit: 100,
      weeklyUsed: 0,
      weeklyLimit: 1000,
      lastUpdated: new Date(),
    };
  }

  private getNextDayReset(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  }
}
