import React, { useEffect, useRef } from 'react';
import { getApiBaseUrl } from '@/lib/http';
import { getStoredAccessToken } from '@/services/api';
import type { MediaRatingValue } from '@/services/fxStream';
import type { VidlinkPlayerEventData, VidlinkProgressMap } from '@/types';

export interface VidlinkPlayerProps {
  url: string;
  streamOrigin?: string;
  title?: string;
  startAt?: number;
  initialProgressJson?: string;
  onMediaData?: (data: VidlinkProgressMap) => void;
  onPlayerEvent?: (event: VidlinkPlayerEventData) => void;
  onRequestExit?: () => void;
  onRatingChange?: (rating: MediaRatingValue) => void;
  onNextEpisode?: (nextSeason: number, nextEpisode: number) => void;
  onUserInteraction?: () => void;
}

export function VidlinkPlayer({
  url,
  streamOrigin,
  title = 'FX Movie Player',
  onPlayerEvent,
  onRequestExit,
  onRatingChange,
  onNextEpisode,
}: VidlinkPlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const callbacksRef = useRef({ onPlayerEvent, onRequestExit, onRatingChange, onNextEpisode });
  callbacksRef.current = { onPlayerEvent, onRequestExit, onRatingChange, onNextEpisode };

  useEffect(() => {
    const allowedOrigin = (() => {
      try {
        return new URL(streamOrigin || url).origin;
      } catch {
        return '';
      }
    })();

    const handleMessage = (event: MessageEvent) => {
      if (allowedOrigin && event.origin !== allowedOrigin) return;
      let raw: unknown = event.data;
      if (typeof raw === 'string') {
        try {
          raw = JSON.parse(raw);
        } catch {
          return;
        }
      }
      if (!raw || typeof raw !== 'object') return;
      const msg = raw as { type?: string; data?: Record<string, unknown> };
      if (msg.type !== 'PLAYER_EVENT' || !msg.data) return;

      const evName = String(msg.data.event || '');
      if (evName === 'back') {
        callbacksRef.current.onRequestExit?.();
        return;
      }
      if (evName === 'rating') {
        const r = msg.data.rating;
        const normalized: MediaRatingValue =
          r === 'dislike' || r === 'like' || r === 'love' ? r : null;
        callbacksRef.current.onRatingChange?.(normalized);
        return;
      }
      if (evName === 'nextepisode') {
        const ns = Number(msg.data.nextSeason);
        const ne = Number(msg.data.nextEpisode);
        if (Number.isFinite(ns) && ns >= 1 && Number.isFinite(ne) && ne >= 1) {
          callbacksRef.current.onNextEpisode?.(Math.floor(ns), Math.floor(ne));
        }
        return;
      }
      if (evName === 'play' || evName === 'pause' || evName === 'seeked' || evName === 'ended' || evName === 'timeupdate') {
        callbacksRef.current.onPlayerEvent?.({
          event: evName,
          currentTime: typeof msg.data.currentTime === 'number' ? msg.data.currentTime : 0,
          duration: typeof msg.data.duration === 'number' ? msg.data.duration : 0,
          mtmdbId: typeof msg.data.mtmdbId === 'number' ? msg.data.mtmdbId : undefined,
          mediaType: msg.data.mediaType === 'tv' ? 'tv' : 'movie',
          season: typeof msg.data.season === 'number' ? msg.data.season : undefined,
          episode: typeof msg.data.episode === 'number' ? msg.data.episode : undefined,
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [url, streamOrigin]);

  // Kirim kredensial akun ke embed via postMessage (aman, tidak lewat URL) agar rating ikut tersimpan ke DB
  const sendAuthToEmbed = async () => {
    try {
      const token = getStoredAccessToken();
      const apiBase = getApiBaseUrl();
      if (!token || !apiBase || !iframeRef.current?.contentWindow) return;
      const targetOrigin = (() => {
        try {
          return new URL(streamOrigin || url).origin;
        } catch {
          return '*';
        }
      })();
      iframeRef.current.contentWindow.postMessage(
        { type: 'PLAYER_COMMAND', action: 'setAuth', apiBase, token },
        targetOrigin,
      );
    } catch {
      // Tetap lanjut via bridge callback onRatingChange
    }
  };

  return (
    <div className="h-full w-full bg-black">
      <iframe
        key={url}
        ref={iframeRef}
        src={url}
        title={title}
        onLoad={() => {
          void sendAuthToEmbed();
        }}
        className="h-full w-full border-0 bg-black"
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
      />
    </div>
  );
}
