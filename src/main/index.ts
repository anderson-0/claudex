import {
  app,
  BrowserWindow,
  Tray,
  Menu,
  nativeImage,
  ipcMain,
  shell,
  screen,
} from 'electron';
import * as path from 'path';
import Store from 'electron-store';
import { ProviderManager } from './providers/manager';
import { TrayIconGenerator } from './utils/tray-icon';
import { AppSettings, ProviderStatus, defaultSettings } from '../shared/types';

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
}

class LumexApp {
  private tray: Tray | null = null;
  private popupWindow: BrowserWindow | null = null;
  private settingsWindow: BrowserWindow | null = null;
  private store: Store<AppSettings>;
  private providerManager: ProviderManager;
  private trayIconGenerator: TrayIconGenerator;
  private refreshInterval: NodeJS.Timeout | null = null;
  private isQuitting: boolean = false;

  constructor() {
    this.store = new Store<AppSettings>({ defaults: defaultSettings });
    this.providerManager = new ProviderManager(this.store);
    this.trayIconGenerator = new TrayIconGenerator();
  }

  // Clean up resources before quitting
  cleanup() {
    this.isQuitting = true;

    // Clear refresh interval
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
      this.refreshInterval = null;
    }

    // Destroy popup window
    if (this.popupWindow && !this.popupWindow.isDestroyed()) {
      this.popupWindow.destroy();
      this.popupWindow = null;
    }

    // Destroy settings window
    if (this.settingsWindow && !this.settingsWindow.isDestroyed()) {
      this.settingsWindow.destroy();
      this.settingsWindow = null;
    }

    // Destroy tray icon
    if (this.tray && !this.tray.isDestroyed()) {
      this.tray.destroy();
      this.tray = null;
    }
  }

  async init() {
    // Hide dock icon on macOS if configured
    if (process.platform === 'darwin' && !this.store.get('showInDock')) {
      app.dock?.hide();
    }

    await app.whenReady();
    this.createTray();
    this.setupIPC();
    this.startAutoRefresh();

    // Initial data fetch
    await this.refreshAllProviders();
  }

  private createTray() {
    const iconPath = this.getIconPath();
    const icon = nativeImage.createFromPath(iconPath);

    // Windows .ico files contain multiple sizes, no need to resize
    // macOS and Linux use the pre-sized icons
    const trayIcon = process.platform === 'win32'
      ? icon
      : icon.resize({ width: 22, height: 22 });

    this.tray = new Tray(trayIcon);

    this.tray.setToolTip('Lumex - AI Usage Monitor');

    // Click to show popup window
    this.tray.on('click', (event, bounds) => {
      this.togglePopup(bounds);
    });

    // Right-click for context menu
    this.tray.on('right-click', () => {
      const contextMenu = Menu.buildFromTemplate([
        { label: 'Settings...', click: () => this.openSettings() },
        { type: 'separator' },
        { label: 'Quit', click: () => this.quit() },
      ]);
      this.tray?.popUpContextMenu(contextMenu);
    });
  }

  // Quit the app cleanly
  quit() {
    this.cleanup();
    app.quit();
  }

  private togglePopup(trayBounds: Electron.Rectangle) {
    if (this.popupWindow && this.popupWindow.isVisible()) {
      this.popupWindow.hide();
      return;
    }

    if (!this.popupWindow) {
      this.createPopupWindow();
    }

    // Position the window near the tray icon
    const windowBounds = this.popupWindow!.getBounds();
    const display = screen.getDisplayNearestPoint({
      x: trayBounds.x,
      y: trayBounds.y,
    });

    let x: number;
    let y: number;

    if (process.platform === 'darwin') {
      // macOS: position below the menu bar, centered on tray icon
      x = Math.round(trayBounds.x + trayBounds.width / 2 - windowBounds.width / 2);
      y = trayBounds.y + trayBounds.height + 4;
    } else if (process.platform === 'win32') {
      // Windows: position above the taskbar
      x = Math.round(trayBounds.x + trayBounds.width / 2 - windowBounds.width / 2);
      y = trayBounds.y - windowBounds.height - 4;
    } else {
      // Linux: try to detect taskbar position
      x = Math.round(trayBounds.x + trayBounds.width / 2 - windowBounds.width / 2);
      y = trayBounds.y < display.bounds.height / 2
        ? trayBounds.y + trayBounds.height + 4
        : trayBounds.y - windowBounds.height - 4;
    }

    // Keep window within screen bounds
    x = Math.max(display.bounds.x, Math.min(x, display.bounds.x + display.bounds.width - windowBounds.width));
    y = Math.max(display.bounds.y, Math.min(y, display.bounds.y + display.bounds.height - windowBounds.height));

    this.popupWindow!.setPosition(x, y, false);
    this.popupWindow!.show();
    this.popupWindow!.focus();
  }

  private createPopupWindow() {
    this.popupWindow = new BrowserWindow({
      width: 360,
      height: 550,
      show: false,
      frame: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      transparent: true,
      hasShadow: true,
      vibrancy: 'popover', // macOS blur effect
      visualEffectState: 'active',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.js'),
      },
    });

    // Load the popup HTML
    this.popupWindow.loadFile(path.join(__dirname, '../renderer/popup.html'));

    // Hide when clicking outside
    this.popupWindow.on('blur', () => {
      this.popupWindow?.hide();
    });

    // Don't destroy, just hide (unless app is quitting)
    this.popupWindow.on('close', (event) => {
      if (!this.isQuitting) {
        event.preventDefault();
        this.popupWindow?.hide();
      }
    });
  }

  private getIconPath(): string {
    const isDev = !app.isPackaged;
    const assetsPath = isDev
      ? path.join(__dirname, '../../assets')
      : path.join(process.resourcesPath, 'assets');

    // Use platform-specific icons
    if (process.platform === 'darwin') {
      // macOS: template image for proper dark/light mode support
      return path.join(assetsPath, 'iconTemplate.png');
    } else if (process.platform === 'win32') {
      // Windows: use .ico file for best quality
      return path.join(assetsPath, 'icon.ico');
    } else {
      // Linux: use 22x22 PNG (standard tray icon size for most Linux DEs)
      return path.join(assetsPath, 'tray-icon-22.png');
    }
  }

  private updateTrayIcon() {
    const providers = this.providerManager.getAll();
    // Calculate average usage for the icon
    const authenticatedProviders = providers.filter(p => p.authenticated && p.usage);

    if (authenticatedProviders.length === 0) {
      // Show default icon
      return;
    }

    const avgSession = authenticatedProviders.reduce(
      (sum, p) => sum + (p.usage?.sessionUsed || 0),
      0
    ) / authenticatedProviders.length;

    const avgWeekly = authenticatedProviders.reduce(
      (sum, p) => sum + (p.usage?.weeklyUsed || 0),
      0
    ) / authenticatedProviders.length;

    const icon = this.trayIconGenerator.generate(avgSession, avgWeekly);
    this.tray?.setImage(icon);
  }

  private async refreshAllProviders() {
    await this.providerManager.refreshAll();
    this.updateTrayIcon();

    // Notify popup window if open
    if (this.popupWindow && !this.popupWindow.isDestroyed()) {
      this.popupWindow.webContents.send('provider-update', this.providerManager.getAll());
    }
  }

  private startAutoRefresh() {
    const interval = this.store.get('refreshInterval') * 1000;

    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }

    this.refreshInterval = setInterval(() => {
      this.refreshAllProviders();
    }, interval);
  }

  private openSettings() {
    if (this.settingsWindow) {
      this.settingsWindow.focus();
      return;
    }

    // Check if Vite dev server is running (for hot-reload development)
    const useDevServer = process.env.VITE_DEV_SERVER === 'true';

    this.settingsWindow = new BrowserWindow({
      width: 600,
      height: 500,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      title: 'Lumex Settings',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.js'),
      },
    });

    if (useDevServer) {
      this.settingsWindow.loadURL('http://localhost:5173');
      this.settingsWindow.webContents.openDevTools();
    } else {
      // Load the built renderer files
      this.settingsWindow.loadFile(
        path.join(__dirname, '../renderer/index.html')
      );
    }

    this.settingsWindow.on('closed', () => {
      this.settingsWindow = null;
    });

    // Show dock icon when settings window is open (macOS)
    if (process.platform === 'darwin') {
      app.dock?.show();
    }

    this.settingsWindow.on('closed', () => {
      if (process.platform === 'darwin' && !this.store.get('showInDock')) {
        app.dock?.hide();
      }
    });
  }

  private setupIPC() {
    ipcMain.handle('get-providers', () => {
      return this.providerManager.getAll();
    });

    ipcMain.handle('get-settings', () => {
      return this.store.store;
    });

    ipcMain.handle('save-settings', (_, settings: AppSettings) => {
      this.store.store = settings;
      this.providerManager.updateSettings(settings);
      this.startAutoRefresh();
      this.updateTrayIcon();
    });

    ipcMain.handle('refresh-provider', async (_, name: string) => {
      return await this.providerManager.refresh(name as any);
    });

    ipcMain.handle('refresh-all', async () => {
      await this.refreshAllProviders();
      return this.providerManager.getAll();
    });

    ipcMain.handle('authenticate-provider', async (_, name: string) => {
      return await this.providerManager.authenticate(name as any);
    });

    ipcMain.handle('set-cursor-api-key', (_, apiKey: string) => {
      return this.providerManager.setCursorApiKey(apiKey || null);
    });

    ipcMain.handle('get-cursor-api-key', () => {
      return this.providerManager.getCursorApiKey();
    });

    ipcMain.handle('set-provider-api-key', (_, name: string, apiKey: string) => {
      return this.providerManager.setProviderApiKey(name as any, apiKey || null);
    });

    ipcMain.handle('get-provider-api-key', (_, name: string) => {
      return this.providerManager.getProviderApiKey(name as any);
    });

    ipcMain.handle('quit-app', () => {
      this.quit();
    });

    ipcMain.handle('switch-claude-account', async () => {
      return await this.providerManager.switchClaudeAccount();
    });

    ipcMain.handle('open-settings', () => {
      this.openSettings();
    });
  }
}

// Start the app
const lumexApp = new LumexApp();
lumexApp.init().catch(console.error);

// Handle app lifecycle
app.on('window-all-closed', () => {
  // Keep running in tray
});

app.on('before-quit', () => {
  // Cleanup
});
