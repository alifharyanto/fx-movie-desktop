import React, { useEffect, useRef } from 'react';
import {
  VIDLINK_ORIGIN,
  VIDLINK_STORAGE_KEY,
  parseVidlinkPayload,
} from '@/services/vidlink';
import type { VidlinkPlayerEventData, VidlinkProgressMap } from '@/types';

export interface VidlinkPlayerProps {
  url: string;
  title?: string;
  startAt?: number;
  initialProgressJson?: string;
  onMediaData?: (data: VidlinkProgressMap) => void;
  onPlayerEvent?: (event: VidlinkPlayerEventData) => void;
  onUserInteraction?: () => void;
}

interface ElectronWebViewElement extends HTMLElement {
  src: string;
  executeJavaScript: (code: string, userGesture?: boolean) => Promise<unknown>;
  addEventListener: (type: string, listener: (...args: any[]) => void) => void;
  removeEventListener: (type: string, listener: (...args: any[]) => void) => void;
}

/**
 * Membangun skrip polling yang berjalan langsung di origin asli https://vidlink.pro
 * (sama persis seperti React Native WebView di fx-movie-apk!).
 */
function buildGuestPollingJs(startAt: number, initialProgressJson?: string): string {
  const safeSeed = initialProgressJson ? JSON.stringify(initialProgressJson) : 'null';
  const targetStart =
    typeof startAt === 'number' && Number.isFinite(startAt) && startAt >= 5
      ? Math.floor(startAt)
      : 0;

  return `
(function() {
  try { window.open = function() { return null; }; } catch (e) {}

  // Seed vidLinkProgress lokal ke origin Vidlink (selalu pilih watched yang lebih jauh)
  try {
    var seedRaw = ${safeSeed};
    if (seedRaw && window.localStorage && !window.__fxSeededOnce) {
      window.__fxSeededOnce = true;
      var seedObj = JSON.parse(seedRaw);
      var existingRaw = window.localStorage.getItem('${VIDLINK_STORAGE_KEY}');
      var existingObj = {};
      if (existingRaw) {
        try { existingObj = JSON.parse(existingRaw) || {}; } catch (e) { existingObj = {}; }
      }
      var merged = Object.assign({}, existingObj);
      Object.keys(seedObj || {}).forEach(function(k) {
        var sEntry = seedObj[k];
        var eEntry = merged[k];
        if (!sEntry || typeof sEntry !== 'object') return;
        var sW = (sEntry.progress && sEntry.progress.watched) || 0;
        var eW = (eEntry && eEntry.progress && eEntry.progress.watched) || 0;
        if (!eEntry || sW > eW) merged[k] = sEntry;
      });
      window.localStorage.setItem('${VIDLINK_STORAGE_KEY}', JSON.stringify(merged));
    }
  } catch (e) {}

  var result = { mediaData: null, video: null, didSeek: false };

  try {
    var rawProg = window.localStorage ? window.localStorage.getItem('${VIDLINK_STORAGE_KEY}') : null;
    if (rawProg) {
      var parsed = JSON.parse(rawProg);
      if (parsed && typeof parsed === 'object') result.mediaData = parsed;
    }
  } catch (e) {}

  try {
    var v = document.querySelector('video');
    if (v && isFinite(v.currentTime)) {
      var target = ${targetStart};
      if (!window.__fxDidSeekDesktop && target >= 5 && isFinite(v.duration) && v.duration > target + 10) {
        if (v.currentTime < 8) {
          v.currentTime = target;
          window.__fxDidSeekDesktop = true;
          result.didSeek = true;
        } else {
          window.__fxDidSeekDesktop = true;
        }
      }
      result.video = {
        currentTime: v.currentTime,
        duration: isFinite(v.duration) ? v.duration : 0,
        paused: Boolean(v.paused),
      };
    }
  } catch (e) {}

  return result;
})();
`;
}

export function VidlinkPlayer({
  url,
  title = 'FX Movie Player',
  startAt = 0,
  initialProgressJson,
  onMediaData,
  onPlayerEvent,
  onUserInteraction,
}: VidlinkPlayerProps) {
  const isElectron = Boolean(window.fxDesktop?.isElectron);
  const webviewRef = useRef<ElectronWebViewElement | null>(null);
  const callbacksRef = useRef({ onMediaData, onPlayerEvent, onUserInteraction });
  callbacksRef.current = { onMediaData, onPlayerEvent, onUserInteraction };

  // Fallback iframe listener (hanya bila dibuka di browser biasa, bukan Electron)
  useEffect(() => {
    if (isElectron) return;
    const handleMessage = (event: MessageEvent) => {
      let originOk = event.origin === VIDLINK_ORIGIN;
      if (!originOk) {
        try {
          const h = new URL(event.origin).hostname.toLowerCase();
          originOk = h === 'vidlink.pro' || h.endsWith('.vidlink.pro');
        } catch {
          originOk = false;
        }
      }
      if (!originOk) return;
      const msg = parseVidlinkPayload(event.data);
      if (!msg) return;
      if (msg.type === 'MEDIA_DATA') callbacksRef.current.onMediaData?.(msg.data);
      else if (msg.type === 'PLAYER_EVENT') callbacksRef.current.onPlayerEvent?.(msg.data);
    };
    const handleMove = () => callbacksRef.current.onUserInteraction?.();
    window.addEventListener('message', handleMessage);
    window.addEventListener('mousemove', handleMove);
    return () => {
      window.removeEventListener('message', handleMessage);
      window.removeEventListener('mousemove', handleMove);
    };
  }, [isElectron]);

  // Electron <webview>: baca localStorage.vidLinkProgress + <video>.currentTime langsung + fallback seek!
  useEffect(() => {
    if (!isElectron) return;
    const wv = webviewRef.current;
    if (!wv) return;

    let stopped = false;
    let lastSec = -1;

    const pollGuest = async () => {
      if (stopped) return;
      try {
        const res = (await wv.executeJavaScript(
          buildGuestPollingJs(startAt, initialProgressJson),
          false,
        )) as {
          mediaData?: VidlinkProgressMap | null;
          video?: { currentTime: number; duration: number; paused: boolean } | null;
        } | null;

        if (!res || stopped) return;

        if (res.mediaData && typeof res.mediaData === 'object') {
          callbacksRef.current.onMediaData?.(res.mediaData);
        }

        if (res.video && Number.isFinite(res.video.currentTime)) {
          const sec = Math.floor(res.video.currentTime);
          if (sec >= 3 && Math.abs(sec - lastSec) >= 2) {
            lastSec = sec;
            callbacksRef.current.onPlayerEvent?.({
              event: res.video.paused ? 'pause' : 'timeupdate',
              currentTime: res.video.currentTime,
              duration: res.video.duration,
            });
          }
        }
      } catch {
        // Guest sedang memuat halaman
      }
    };

    const onDomReady = () => {
      void pollGuest();
    };
    wv.addEventListener('dom-ready', onDomReady);

    const timer = setInterval(() => {
      void pollGuest();
    }, 2000);

    return () => {
      stopped = true;
      clearInterval(timer);
      wv.removeEventListener('dom-ready', onDomReady);
    };
  }, [isElectron, url, startAt, initialProgressJson]);

  if (isElectron) {
    return (
      <div className="h-full w-full bg-black">
        <webview
          key={url}
          ref={(el) => {
            webviewRef.current = el as unknown as ElectronWebViewElement | null;
          }}
          src={url}
          partition="persist:vidlink"
          allowpopups={false}
          className="h-full w-full bg-black"
          style={{ width: '100%', height: '100%', display: 'flex' }}
        />
      </div>
    );
  }

  return (
    <div className="h-full w-full bg-black">
      <iframe
        key={url}
        src={url}
        title={title}
        className="h-full w-full border-0 bg-black"
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
      />
    </div>
  );
}
