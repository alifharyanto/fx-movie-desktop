const { app, BrowserWindow, ipcMain, shell, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

// YouTube Error 153 terjadi saat app packaged (file://) tidak mengirim HTTP Referer.
// Header ini disuntikkan khusus untuk request embed YouTube agar localStorage file:// tetap utuh.
const YOUTUBE_EMBED_REFERER_ORIGIN = 'https://fxdev-fxintelligence.vercel.app';
const YOUTUBE_EMBED_REFERER = `${YOUTUBE_EMBED_REFERER_ORIGIN}/`;
const YOUTUBE_REQUEST_FILTER = {
  urls: [
    '*://youtube.com/*',
    '*://*.youtube.com/*',
    '*://youtube-nocookie.com/*',
    '*://*.youtube-nocookie.com/*',
    '*://*.googlevideo.com/*',
  ],
};

const ALLOWED_EXTERNAL_HOSTS = [
  'apifxdeveloper-movie.vercel.app',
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
  const rawPlatform = os.platform();
  const platformLabel =
    rawPlatform === 'win32'
      ? 'Windows'
      : rawPlatform === 'darwin'
        ? 'macOS'
        : rawPlatform === 'linux'
          ? 'Linux'
          : rawPlatform;
  return {
    platform: platformLabel,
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

// ── Offline Download Manager (Khusus Electron Desktop — bukan web, bukan .mp4) ──
const activeDownloadControllers = new Map();
let offlineServer = null;
let offlineServerPort = 0;

function ensureOfflineServer() {
  if (offlineServer && offlineServerPort > 0) return Promise.resolve(offlineServerPort);
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Range');
      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        return res.end();
      }
      try {
        const reqPath = decodeURIComponent(new URL(req.url || '/', 'http://127.0.0.1').pathname);
        const relPath = reqPath.replace(/^\/+/, '');
        if (!relPath || relPath.includes('..')) {
          res.statusCode = 403;
          return res.end('Forbidden');
        }
        const root = path.resolve(getOfflineRootDir());
        const filePath = path.resolve(root, relPath);
        if (!filePath.startsWith(root + path.sep) || !fs.existsSync(filePath)) {
          res.statusCode = 404;
          return res.end('Not found');
        }
        const stat = fs.statSync(filePath);
        const ext = path.extname(filePath).toLowerCase();
        const contentType =
          ext === '.mpd'
            ? 'application/dash+xml'
            : ext === '.m3u8'
              ? 'application/vnd.apple.mpegurl'
              : ext === '.vtt'
                ? 'text/vtt; charset=utf-8'
                : 'video/iso.segment';

        res.setHeader('Content-Type', contentType);
        res.setHeader('Accept-Ranges', 'bytes');

        const rangeHeader = req.headers.range;
        if (rangeHeader) {
          const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
          if (match) {
            const start = Number(match[1]);
            const end = match[2] ? Math.min(stat.size - 1, Number(match[2])) : stat.size - 1;
            res.statusCode = 206;
            res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
            res.setHeader('Content-Length', end - start + 1);
            return fs.createReadStream(filePath, { start, end }).pipe(res);
          }
        }
        res.setHeader('Content-Length', stat.size);
        fs.createReadStream(filePath).pipe(res);
      } catch {
        res.statusCode = 500;
        res.end('Internal error');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      offlineServer = server;
      offlineServerPort = addr && typeof addr === 'object' ? addr.port : 0;
      resolve(offlineServerPort);
    });
  });
}

function buildLocalDashManifest(plan) {
  const durSec = Math.max(1, Number(plan.durationSec) || 1);
  const vCount = plan.video.segments.length;
  const vSegDurMs = Math.max(100, Math.round((durSec * 1000) / Math.max(1, vCount)));
  const vMime = plan.video.mimeType || 'video/mp4';
  const vCodecs = plan.video.codecs || plan.selectedQuality?.codecs || 'avc1.64001f';
  const vWidth = plan.selectedQuality?.width || 1280;
  const vHeight = plan.selectedQuality?.height || 720;
  const vBw = Math.max(100000, (plan.selectedQuality?.bitrate || 1500) * 1000);
  const vInit = plan.video.initUrl ? `<Initialization sourceURL="v/init.fxseg"/>` : '';
  const vSegs = plan.video.segments
    .map((_, i) => `<SegmentURL media="v/${String(i).padStart(5, '0')}.fxseg"/>`)
    .join('\n          ');

  let audioBlock = '';
  if (plan.audio?.segments?.length) {
    const aCount = plan.audio.segments.length;
    const aSegDurMs = Math.max(100, Math.round((durSec * 1000) / Math.max(1, aCount)));
    const aMime = plan.audio.mimeType || 'audio/mp4';
    const aCodecs = plan.audio.codecs || 'mp4a.40.2';
    const aLang = plan.audio.lang || 'id';
    const aInit = plan.audio.initUrl ? `<Initialization sourceURL="a/init.fxseg"/>` : '';
    const aSegs = plan.audio.segments
      .map((_, i) => `<SegmentURL media="a/${String(i).padStart(5, '0')}.fxseg"/>`)
      .join('\n          ');
    audioBlock = `
    <AdaptationSet contentType="audio" lang="${aLang}" mimeType="${aMime}" segmentAlignment="true">
      <Representation id="audio" bandwidth="128000" codecs="${aCodecs}">
        <SegmentList timescale="1000" duration="${aSegDurMs}">
          ${aInit}
          ${aSegs}
        </SegmentList>
      </Representation>
    </AdaptationSet>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" mediaPresentationDuration="PT${durSec}S" minBufferTime="PT2S" profiles="urn:mpeg:dash:profile:isoff-on-demand:2011">
  <Period id="0" duration="PT${durSec}S">
    <AdaptationSet contentType="video" mimeType="${vMime}" width="${vWidth}" height="${vHeight}" segmentAlignment="true">
      <Representation id="video" bandwidth="${vBw}" codecs="${vCodecs}" width="${vWidth}" height="${vHeight}">
        <SegmentList timescale="1000" duration="${vSegDurMs}">
          ${vInit}
          ${vSegs}
        </SegmentList>
      </Representation>
    </AdaptationSet>${audioBlock}
  </Period>
</MPD>`;
}

function buildLocalHlsManifest(plan) {
  const durSec = Math.max(1, Number(plan.durationSec) || 1);
  const segDur = Math.max(1, Math.round((durSec / Math.max(1, plan.video.segments.length)) * 100) / 100);
  const lines = ['#EXTM3U', '#EXT-X-VERSION:7', `#EXT-X-TARGETDURATION:${Math.ceil(segDur)}`, '#EXT-X-MEDIA-SEQUENCE:0'];
  if (plan.video.initUrl) lines.push('#EXT-X-MAP:URI="v/init.fxseg"');
  plan.video.segments.forEach((_, i) => {
    lines.push(`#EXTINF:${segDur},`);
    lines.push(`v/${String(i).padStart(5, '0')}.fxseg`);
  });
  lines.push('#EXT-X-ENDLIST');
  return lines.join('\n');
}

function getOfflineRootDir() {
  return path.join(app.getPath('userData'), 'offline-downloads');
}

function sanitizeMediaKey(key) {
  return String(key || '').replace(/[^a-zA-Z0-9_-]/g, '_');
}

const UPSTREAM_CDN_HEADERS = {
  Referer: 'https://vidlink.pro/',
  Origin: 'https://vidlink.pro',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36',
  Accept: '*/*',
};

function resolveDirectCdnTarget(proxyOrUrl) {
  try {
    const match = String(proxyOrUrl || '').match(/\/api\/proxy\/([^/?]+)(\/[^?]*)?(\?.*)?$/);
    if (!match) return null;
    const cfg = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8'));
    if (!cfg?.origin || !/^https?:\/\//i.test(cfg.origin)) return null;
    return {
      url: `${cfg.origin}${match[2] || '/'}${match[3] || ''}`,
      headers: { ...UPSTREAM_CDN_HEADERS, ...(cfg.headers || {}) },
    };
  } catch {
    return null;
  }
}

async function downloadFileToPath(url, filePath, signal, state) {
  const direct = state && !state.directBlocked ? resolveDirectCdnTarget(url) : null;
  let lastErr = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (signal?.aborted) throw new Error('DOWNLOAD_CANCELLED');
    const useDirect = Boolean(direct && !state?.directBlocked && attempt < 2);
    const targetUrl = useDirect && direct ? direct.url : url;
    const fetchOpts = useDirect && direct ? { signal, headers: direct.headers } : { signal };
    try {
      const res = await fetch(targetUrl, fetchOpts);
      if (!res.ok) {
        if (useDirect && (res.status === 401 || res.status === 403)) {
          if (state) state.directBlocked = true;
          continue;
        }
        throw new Error(`HTTP ${res.status} saat mengunduh segmen`);
      }
      const arr = await res.arrayBuffer();
      if (!arr.byteLength) throw new Error('Segmen unduhan kosong');
      await fsp.writeFile(filePath, Buffer.from(arr));
      return arr.byteLength;
    } catch (err) {
      if (signal?.aborted || err?.name === 'AbortError') throw new Error('DOWNLOAD_CANCELLED');
      lastErr = err;
      const delayMs = Math.min(5000, 400 * Math.pow(2, attempt));
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastErr || new Error('Gagal mengunduh segmen');
}

ipcMain.handle('fx:offline-list', async () => {
  const root = getOfflineRootDir();
  if (!fs.existsSync(root)) return [];
  const entries = await fsp.readdir(root, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const metaPath = path.join(root, entry.name, 'meta.json');
    if (!fs.existsSync(metaPath)) continue;
    try {
      const raw = await fsp.readFile(metaPath, 'utf8');
      results.push(JSON.parse(raw));
    } catch {}
  }
  return results.sort((a, b) => (b.downloadedAt || 0) - (a.downloadedAt || 0));
});

ipcMain.handle('fx:offline-remove', async (_event, mediaKey) => {
  const safe = sanitizeMediaKey(mediaKey);
  if (!safe) return false;
  const ctrl = activeDownloadControllers.get(safe);
  if (ctrl) {
    ctrl.abort();
    activeDownloadControllers.delete(safe);
  }
  const dir = path.join(getOfflineRootDir(), safe);
  if (fs.existsSync(dir)) {
    await fsp.rm(dir, { recursive: true, force: true });
  }
  return true;
});

ipcMain.handle('fx:offline-cancel', (_event, mediaKey) => {
  const safe = sanitizeMediaKey(mediaKey);
  const ctrl = activeDownloadControllers.get(safe);
  if (ctrl) {
    ctrl.abort();
    activeDownloadControllers.delete(safe);
    return true;
  }
  return false;
});

ipcMain.handle('fx:offline-start', async (_event, payload) => {
  const { streamBaseUrl, plan, meta } = payload || {};
  if (!streamBaseUrl || !plan?.mediaKey || !plan?.video?.segments?.length) {
    throw new Error('Data unduhan offline tidak lengkap.');
  }
  const safeKey = sanitizeMediaKey(plan.mediaKey);
  const baseUrl = String(streamBaseUrl).replace(/\/+$/, '');
  const dir = path.join(getOfflineRootDir(), safeKey);
  const videoDir = path.join(dir, 'v');
  const audioDir = path.join(dir, 'a');
  const subDir = path.join(dir, 's');

  const existingCtrl = activeDownloadControllers.get(safeKey);
  if (existingCtrl) existingCtrl.abort();
  const controller = new AbortController();
  activeDownloadControllers.set(safeKey, controller);

  const sendProgress = (data) => {
    mainWindow?.webContents.send('fx:offline-progress', {
      mediaKey: plan.mediaKey,
      ...data,
    });
  };

  try {
    await fsp.mkdir(videoDir, { recursive: true });
    await fsp.mkdir(audioDir, { recursive: true });
    await fsp.mkdir(subDir, { recursive: true });

    const jobs = [];
    if (plan.video.initUrl) {
      jobs.push({ url: `${baseUrl}${plan.video.initUrl}`, file: path.join(videoDir, 'init.fxseg') });
    }
    plan.video.segments.forEach((u, i) => {
      jobs.push({ url: u.startsWith('http') ? u : `${baseUrl}${u}`, file: path.join(videoDir, `${String(i).padStart(5, '0')}.fxseg`) });
    });
    if (plan.audio?.initUrl) {
      jobs.push({ url: `${baseUrl}${plan.audio.initUrl}`, file: path.join(audioDir, 'init.fxseg') });
    }
    if (Array.isArray(plan.audio?.segments)) {
      plan.audio.segments.forEach((u, i) => {
        jobs.push({ url: u.startsWith('http') ? u : `${baseUrl}${u}`, file: path.join(audioDir, `${String(i).padStart(5, '0')}.fxseg`) });
      });
    }
    const savedSubs = [];
    if (Array.isArray(plan.subtitles)) {
      const subRank = (s) => {
        const c = String(s?.languageCode || '').toLowerCase();
        const l = String(s?.language || '').toLowerCase();
        if (c.startsWith('id') || c === 'ind' || l.includes('indo')) return 0;
        if (c.startsWith('en') || c === 'eng' || l.includes('english') || l.includes('inggris')) return 1;
        if (c.startsWith('ms') || l.includes('melayu') || l.includes('malay')) return 2;
        return 3;
      };
      [...plan.subtitles]
        .filter((s) => Boolean(s?.proxyUrl))
        .sort((a, b) => subRank(a) - subRank(b))
        .slice(0, 6)
        .forEach((s, i) => {
          const fileName = `sub_${i}.vtt`;
          jobs.push({
            url: s.proxyUrl.startsWith('http') ? s.proxyUrl : `${baseUrl}${s.proxyUrl}`,
            file: path.join(subDir, fileName),
          });
          savedSubs.push({ language: s.language, languageCode: s.languageCode, file: fileName });
        });
    }

    let completed = 0;
    let totalBytes = 0;
    const total = jobs.length;
    const concurrency = 8;
    const dlState = { directBlocked: false };
    let cursor = 0;

    sendProgress({ status: 'downloading', completed: 0, total, percent: 0, bytes: 0 });

    const worker = async () => {
      while (cursor < total) {
        if (controller.signal.aborted) throw new Error('DOWNLOAD_CANCELLED');
        const idx = cursor;
        cursor += 1;
        const job = jobs[idx];
        const size = await downloadFileToPath(job.url, job.file, controller.signal, dlState);
        totalBytes += size;
        completed += 1;
        if (completed === total || completed % 8 === 0) {
          sendProgress({
            status: 'downloading',
            completed,
            total,
            percent: Math.round((completed / total) * 100),
            bytes: totalBytes,
          });
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => worker()));

    const manifestName = plan.streamType === 'hls' ? 'manifest.m3u8' : 'manifest.mpd';
    const manifestContent =
      plan.streamType === 'hls' ? buildLocalHlsManifest(plan) : buildLocalDashManifest(plan);
    await fsp.writeFile(path.join(dir, manifestName), manifestContent, 'utf8');

    const record = {
      mediaKey: plan.mediaKey,
      id: meta?.id ?? '',
      mediaType: meta?.mediaType ?? (String(plan.mediaKey).startsWith('tv:') ? 'tv' : 'movie'),
      season: meta?.season ?? null,
      episode: meta?.episode ?? null,
      title: meta?.title ?? 'FX Movie',
      posterUrl: meta?.posterUrl ?? null,
      backdropUrl: meta?.backdropUrl ?? null,
      streamType: plan.streamType,
      manifestName,
      quality: plan.selectedQuality,
      audioTrack: plan.audioTrack,
      durationSec: plan.durationSec || 0,
      videoSegments: plan.video.segments.length,
      audioSegments: plan.audio?.segments?.length || 0,
      subtitles: savedSubs,
      sizeBytes: totalBytes,
      downloadedAt: Date.now(),
      storageDir: dir,
      status: 'completed',
    };

    await fsp.writeFile(path.join(dir, 'meta.json'), JSON.stringify(record, null, 2), 'utf8');
    sendProgress({ status: 'completed', completed: total, total, percent: 100, bytes: totalBytes });
    return record;
  } catch (err) {
    const cancelled = controller.signal.aborted || String(err?.message) === 'DOWNLOAD_CANCELLED';
    await fsp.rm(dir, { recursive: true, force: true }).catch(() => {});
    sendProgress({ status: cancelled ? 'cancelled' : 'error', error: cancelled ? undefined : String(err?.message || err) });
    if (cancelled) return null;
    throw err;
  } finally {
    activeDownloadControllers.delete(safeKey);
  }
});

ipcMain.handle('fx:offline-get-playback-url', async (_event, mediaKey) => {
  const safeKey = sanitizeMediaKey(mediaKey);
  const dir = path.join(getOfflineRootDir(), safeKey);
  const metaPath = path.join(dir, 'meta.json');
  if (!fs.existsSync(metaPath)) return null;
  const meta = JSON.parse(await fsp.readFile(metaPath, 'utf8'));
  const port = await ensureOfflineServer();
  const manifestName = meta.manifestName || (meta.streamType === 'hls' ? 'manifest.m3u8' : 'manifest.mpd');
  const baseUrl = `http://127.0.0.1:${port}/${encodeURIComponent(safeKey)}`;
  return {
    url: `${baseUrl}/${manifestName}`,
    streamType: meta.streamType || 'dash',
    subtitles: Array.isArray(meta.subtitles)
      ? meta.subtitles.map((s) => ({
          language: s.language,
          languageCode: s.languageCode,
          url: `${baseUrl}/s/${s.file}`,
        }))
      : [],
    meta,
  };
});

app.whenReady().then(() => {
  // Pastikan header Origin aman dan izinkan autoplay audio/video di Electron
  app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

  // Suntikkan HTTP Referer valid untuk YouTube embed agar Error 153 tidak muncul di build file://
  session.defaultSession.webRequest.onBeforeSendHeaders(
    YOUTUBE_REQUEST_FILTER,
    (details, callback) => {
      const requestHeaders = { ...(details.requestHeaders || {}) };
      let refererKey = null;
      let originKey = null;
      for (const key of Object.keys(requestHeaders)) {
        const lower = key.toLowerCase();
        if (lower === 'referer') refererKey = key;
        if (lower === 'origin') originKey = key;
      }

      const currentReferer = refererKey ? String(requestHeaders[refererKey] || '').trim() : '';
      const missingOrFileReferer =
        !currentReferer ||
        currentReferer === 'null' ||
        currentReferer.startsWith('file://');

      if (missingOrFileReferer) {
        if (refererKey && refererKey !== 'Referer') delete requestHeaders[refererKey];
        requestHeaders['Referer'] = YOUTUBE_EMBED_REFERER;
      }

      if (originKey) {
        const currentOrigin = String(requestHeaders[originKey] || '').trim();
        if (
          !currentOrigin ||
          currentOrigin === 'null' ||
          currentOrigin.startsWith('file://')
        ) {
          if (originKey !== 'Origin') delete requestHeaders[originKey];
          requestHeaders['Origin'] = YOUTUBE_EMBED_REFERER_ORIGIN;
        }
      }

      callback({ requestHeaders });
    },
  );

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
