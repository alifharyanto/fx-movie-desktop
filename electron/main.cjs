const { app, BrowserWindow, ipcMain, shell, session } = require('electron');
const path = require('node:path');
const os = require('node:os');

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

const ALLOWED_EXTERNAL_HOSTS = [
  'vidlink.pro',
  'youtube-nocookie.com',
  'youtube.com',
  'youtu.be',
  'image.tmdb.org',
  'img.youtube.com',
  'localhost',
  '127.0.0.1',
];

const BLOCKED_SCHEMES = [
  'intent:',
  'market:',
  'shopee:',
  'shopeeid:',
  'tokopedia:',
  'lazada:',
  'gojek:',
  'grab:',
  'bukalapak:',
  'blibli:',
  'tel:',
  'sms:',
  'whatsapp:',
];

function isBlockedAdPopup(rawUrl) {
  const lower = String(rawUrl || '').trim().toLowerCase();
  if (!lower) return true;
  if (BLOCKED_SCHEMES.some((s) => lower.startsWith(s))) return true;
  if (!lower.startsWith('http://') && !lower.startsWith('https://')) return true;
  try {
    const host = new URL(lower).hostname.toLowerCase();
    return !ALLOWED_EXTERNAL_HOSTS.some((h) => host === h || host.endsWith('.' + h));
  } catch {
    return true;
  }
}

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 620,
    backgroundColor: '#000000',
    title: 'FX Movie',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      webviewTag: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Blokir semua popup/tab iklan baru dari embed Vidlink (Shopee, judol, dll.)
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isBlockedAdPopup(url)) {
      return { action: 'deny' };
    }
    shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });

  // Cegah redirect top-frame keluar dari aplikasi React / dev server
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowedPrefixes = [
      process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173',
      'file://',
    ];
    if (!allowedPrefixes.some((p) => url.startsWith(p))) {
      event.preventDefault();
    }
  });

  // Blokir semua popup/tab iklan baru dari <webview> Vidlink juga
  mainWindow.webContents.on('did-attach-webview', (_event, guestContents) => {
    guestContents.setWindowOpenHandler(({ url }) => {
      if (isBlockedAdPopup(url)) {
        return { action: 'deny' };
      }
      shell.openExternal(url).catch(() => {});
      return { action: 'deny' };
    });

    guestContents.on('will-navigate', (navEvent, url) => {
      const lower = String(url || '').toLowerCase();
      if (BLOCKED_SCHEMES.some((s) => lower.startsWith(s))) {
        navEvent.preventDefault();
        return;
      }
      try {
        const host = new URL(lower).hostname.toLowerCase();
        const allowed = ALLOWED_EXTERNAL_HOSTS.some(
          (h) => host === h || host.endsWith('.' + h),
        );
        if (!allowed) {
          navEvent.preventDefault();
        }
      } catch {
        navEvent.preventDefault();
      }
    });
  });

  // Sinkronkan event fullscreen agar UI React tahu
  mainWindow.on('enter-full-screen', () => {
    mainWindow?.webContents.send('fx:fullscreen-changed', true);
  });
  mainWindow.on('leave-full-screen', () => {
    mainWindow?.webContents.send('fx:fullscreen-changed', false);
  });

  if (isDev) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC Handlers
ipcMain.handle('fx:open-external', async (_event, url) => {
  if (typeof url === 'string' && /^https?:\/\//i.test(url.trim())) {
    await shell.openExternal(url.trim());
    return true;
  }
  return false;
});

ipcMain.handle('fx:set-fullscreen', (_event, enabled) => {
  if (!mainWindow) return false;
  mainWindow.setFullScreen(Boolean(enabled));
  return mainWindow.isFullScreen();
});

ipcMain.handle('fx:get-fullscreen', () => {
  return mainWindow ? mainWindow.isFullScreen() : false;
});

ipcMain.handle('fx:get-device-info', () => {
  const cpus = os.cpus();
  return {
    platform: os.platform(),
    arch: os.arch(),
    osVersion: os.release(),
    hostname: os.hostname(),
    totalMemoryGb: Math.round((os.totalmem() / (1024 * 1024 * 1024)) * 10) / 10,
    cpuModel: cpus && cpus[0] ? cpus[0].model : 'Unknown CPU',
    electronVersion: process.versions.electron,
    chromeVersion: process.versions.chrome,
  };
});

ipcMain.handle('fx:clear-cache', async () => {
  if (session.defaultSession) {
    await session.defaultSession.clearCache();
  }
  return true;
});

app.whenReady().then(() => {
  // Pastikan header Origin aman dan izinkan autoplay audio/video di Electron
  app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
