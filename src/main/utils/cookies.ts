import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { execSync } from 'child_process';

interface Cookie {
  name: string;
  value: string;
  domain: string;
  path: string;
  expires: number;
  httpOnly: boolean;
  secure: boolean;
}

// Cache for the Chrome decryption key
let chromeKeyCache: Buffer | null = null;

/**
 * Cross-platform browser cookie reader
 * Supports Chrome, Firefox, and Safari cookies
 */
export class CookieReader {
  /**
   * Get cookies for a specific domain from Chrome
   */
  async getChromeCookies(domain: string): Promise<Cookie[]> {
    const cookiePath = this.getChromeCookiePath();
    if (!cookiePath || !fs.existsSync(cookiePath)) {
      return [];
    }

    try {
      // Chrome cookies are in SQLite format and encrypted
      // We need to copy the file first to avoid locks
      const tempPath = path.join(os.tmpdir(), `chrome_cookies_${Date.now()}.db`);
      fs.copyFileSync(cookiePath, tempPath);

      const Database = require('better-sqlite3');
      const db = new Database(tempPath, { readonly: true });

      const rows = db
        .prepare(
          `SELECT name, value, encrypted_value, host_key, path, expires_utc, is_httponly, is_secure
           FROM cookies
           WHERE host_key LIKE ?`
        )
        .all(`%${domain}%`);

      db.close();
      fs.unlinkSync(tempPath);

      // Decrypt cookies based on platform
      return rows.map((row: any) => ({
        name: row.name,
        value: row.value || this.decryptValue(row.encrypted_value),
        domain: row.host_key,
        path: row.path,
        expires: this.chromeTimeToUnix(row.expires_utc),
        httpOnly: !!row.is_httponly,
        secure: !!row.is_secure,
      }));
    } catch (error) {
      console.error('Error reading Chrome cookies:', error);
      return [];
    }
  }

  /**
   * Get cookies for a specific domain from Firefox
   */
  async getFirefoxCookies(domain: string): Promise<Cookie[]> {
    const profilePath = this.getFirefoxProfilePath();
    if (!profilePath) {
      return [];
    }

    const cookiePath = path.join(profilePath, 'cookies.sqlite');
    if (!fs.existsSync(cookiePath)) {
      return [];
    }

    try {
      const tempPath = path.join(os.tmpdir(), `firefox_cookies_${Date.now()}.db`);
      fs.copyFileSync(cookiePath, tempPath);

      const Database = require('better-sqlite3');
      const db = new Database(tempPath, { readonly: true });

      const rows = db
        .prepare(
          `SELECT name, value, host, path, expiry, isHttpOnly, isSecure
           FROM moz_cookies
           WHERE host LIKE ?`
        )
        .all(`%${domain}%`);

      db.close();
      fs.unlinkSync(tempPath);

      return rows.map((row: any) => ({
        name: row.name,
        value: row.value,
        domain: row.host,
        path: row.path,
        expires: row.expiry,
        httpOnly: !!row.isHttpOnly,
        secure: !!row.isSecure,
      }));
    } catch (error) {
      console.error('Error reading Firefox cookies:', error);
      return [];
    }
  }

  /**
   * Get cookies from Safari (macOS only)
   */
  async getSafariCookies(domain: string): Promise<Cookie[]> {
    if (process.platform !== 'darwin') {
      return [];
    }

    const cookiePath = path.join(
      os.homedir(),
      'Library/Cookies/Cookies.binarycookies'
    );

    if (!fs.existsSync(cookiePath)) {
      return [];
    }

    // Safari uses a binary format that's complex to parse
    // For now, return empty and rely on Chrome/Firefox
    // A full implementation would parse the binary cookie format
    console.log('Safari cookie reading not yet implemented');
    return [];
  }

  /**
   * Try to get cookies from any available browser
   */
  async getCookies(domain: string): Promise<Cookie[]> {
    // Try Chrome first, then Firefox, then Safari
    let cookies = await this.getChromeCookies(domain);
    if (cookies.length > 0) return cookies;

    cookies = await this.getFirefoxCookies(domain);
    if (cookies.length > 0) return cookies;

    cookies = await this.getSafariCookies(domain);
    return cookies;
  }

  /**
   * Get a specific cookie by name and domain
   */
  async getCookie(domain: string, name: string): Promise<Cookie | null> {
    const cookies = await this.getCookies(domain);
    return cookies.find(c => c.name === name) || null;
  }

  private getChromeCookiePath(): string | null {
    const platform = process.platform;
    const home = os.homedir();

    switch (platform) {
      case 'darwin':
        return path.join(
          home,
          'Library/Application Support/Google/Chrome/Default/Cookies'
        );
      case 'win32':
        return path.join(
          home,
          'AppData/Local/Google/Chrome/User Data/Default/Network/Cookies'
        );
      case 'linux':
        return path.join(home, '.config/google-chrome/Default/Cookies');
      default:
        return null;
    }
  }

  private getFirefoxProfilePath(): string | null {
    const platform = process.platform;
    const home = os.homedir();
    let profilesPath: string;

    switch (platform) {
      case 'darwin':
        profilesPath = path.join(home, 'Library/Application Support/Firefox/Profiles');
        break;
      case 'win32':
        profilesPath = path.join(home, 'AppData/Roaming/Mozilla/Firefox/Profiles');
        break;
      case 'linux':
        profilesPath = path.join(home, '.mozilla/firefox');
        break;
      default:
        return null;
    }

    if (!fs.existsSync(profilesPath)) {
      return null;
    }

    // Find the default profile
    const profiles = fs.readdirSync(profilesPath);
    const defaultProfile = profiles.find(
      p => p.endsWith('.default') || p.endsWith('.default-release')
    );

    if (defaultProfile) {
      return path.join(profilesPath, defaultProfile);
    }

    // Just use the first profile if no default found
    return profiles.length > 0 ? path.join(profilesPath, profiles[0]) : null;
  }

  private chromeTimeToUnix(chromeTime: number): number {
    // Chrome stores time as microseconds since Jan 1, 1601
    // Convert to Unix timestamp (seconds since Jan 1, 1970)
    const epochDiff = 11644473600; // Seconds between 1601 and 1970
    return Math.floor(chromeTime / 1000000) - epochDiff;
  }

  private decryptValue(encryptedValue: Buffer): string {
    if (!encryptedValue || encryptedValue.length === 0) {
      return '';
    }

    try {
      // Check the encryption version prefix
      const prefix = encryptedValue.slice(0, 3).toString('utf8');

      if (process.platform === 'darwin') {
        // macOS: v10 prefix means AES-128-CBC encrypted with Keychain key
        if (prefix === 'v10') {
          return this.decryptMacOS(encryptedValue);
        }
      } else if (process.platform === 'win32') {
        // Windows: v10 prefix means DPAPI encrypted
        if (prefix === 'v10') {
          return this.decryptWindows(encryptedValue);
        }
      } else if (process.platform === 'linux') {
        // Linux: v10 or v11 prefix
        if (prefix === 'v10' || prefix === 'v11') {
          return this.decryptLinux(encryptedValue);
        }
      }

      // If no prefix or unrecognized, try to return as-is (unencrypted)
      return encryptedValue.toString('utf8');
    } catch (error) {
      console.error('Cookie decryption error:', error);
      return '';
    }
  }

  private decryptMacOS(encryptedValue: Buffer): string {
    try {
      // Get the encryption key from macOS Keychain
      const key = this.getMacOSChromeKey();
      if (!key) {
        return '';
      }

      // Skip the 'v10' prefix (3 bytes)
      const encrypted = encryptedValue.slice(3);

      // Chrome on macOS uses AES-128-CBC with a fixed IV of spaces
      const iv = Buffer.alloc(16, ' ');

      const decipher = crypto.createDecipheriv('aes-128-cbc', key, iv);
      decipher.setAutoPadding(false); // Handle padding manually

      let decrypted = decipher.update(encrypted);
      decrypted = Buffer.concat([decrypted, decipher.final()]);

      // Remove PKCS7 padding manually
      const padLen = decrypted[decrypted.length - 1];
      if (padLen > 0 && padLen <= 16) {
        // Verify padding is valid
        let validPadding = true;
        for (let i = decrypted.length - padLen; i < decrypted.length; i++) {
          if (decrypted[i] !== padLen) {
            validPadding = false;
            break;
          }
        }
        if (validPadding) {
          decrypted = decrypted.slice(0, decrypted.length - padLen);
        }
      }

      // Convert to string and clean up
      let result = decrypted.toString('utf8');

      // WorkosCursorSessionToken specifically starts with 'user_' - find that pattern
      const userMatch = result.indexOf('user_');
      if (userMatch !== -1) {
        result = result.slice(userMatch);
      } else {
        // Fallback: find the first sequence of printable ASCII characters
        const match = result.match(/[a-zA-Z0-9_\-\.]{10,}/);
        if (match && match.index !== undefined) {
          result = result.slice(match.index);
        }
      }

      // Strip any remaining control characters
      result = result.replace(/[\x00-\x1F\x7F-\x9F]/g, '');
      return result;
    } catch (error) {
      console.error('macOS decryption error:', error);
      return '';
    }
  }

  private getMacOSChromeKey(): Buffer | null {
    if (chromeKeyCache) {
      return chromeKeyCache;
    }

    try {
      // Get the Chrome Safe Storage password from Keychain
      const result = execSync(
        'security find-generic-password -s "Chrome Safe Storage" -w',
        { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
      ).trim();

      // Derive the key using PBKDF2
      // Chrome uses 1003 iterations with 'saltysalt' as salt
      const salt = 'saltysalt';
      const iterations = 1003;
      const keyLength = 16;

      chromeKeyCache = crypto.pbkdf2Sync(result, salt, iterations, keyLength, 'sha1');
      return chromeKeyCache;
    } catch (error) {
      console.error('Failed to get Chrome key from Keychain:', error);
      return null;
    }
  }

  private decryptWindows(encryptedValue: Buffer): string {
    // Windows uses DPAPI which requires native bindings
    // For now, we'll note this limitation
    // A full implementation would use node-dpapi or similar
    console.log('Windows DPAPI decryption requires additional setup');
    return '';
  }

  private decryptLinux(encryptedValue: Buffer): string {
    try {
      // Linux Chrome uses a hardcoded password 'peanuts' if no keyring
      // Or retrieves from GNOME Keyring / KWallet
      const password = 'peanuts';
      const salt = 'saltysalt';
      const iterations = 1;
      const keyLength = 16;

      const key = crypto.pbkdf2Sync(password, salt, iterations, keyLength, 'sha1');

      // Skip the 'v10' or 'v11' prefix (3 bytes)
      const encrypted = encryptedValue.slice(3);

      const iv = Buffer.alloc(16, ' ');
      const decipher = crypto.createDecipheriv('aes-128-cbc', key, iv);
      decipher.setAutoPadding(true);

      let decrypted = decipher.update(encrypted);
      decrypted = Buffer.concat([decrypted, decipher.final()]);

      // Remove padding and control characters
      let result = decrypted.toString('utf8');
      result = result.replace(/[\x00-\x1F\x7F-\x9F]/g, '');
      return result;
    } catch (error) {
      console.error('Linux decryption error:', error);
      return '';
    }
  }
}

export const cookieReader = new CookieReader();
