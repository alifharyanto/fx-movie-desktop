import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { OfflinePlayer } from '@/components/player/OfflinePlayer';
import { VidlinkPlayer } from '@/components/player/VidlinkPlayer';
import { fetchFxEmbedUrl, type MediaRatingValue } from '@/services/fxStream';
import { getDesktopOfflinePlaybackUrl } from '@/services/offlineDownload';
import { getSavedStartTime } from '@/services/vidlink';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore } from '@/store/settingsStore';
import type { MediaType, VidlinkPlayerEventData } from '@/types';

interface PlayerRouteState {
  offline?: boolean;
  mediaKey?: string;
  title?: string;
  season?: number;
  episode?: number;
  startAt?: number;
  runtimeMinutes?: number | null;
  posterPath?: string | null;
  backdropPath?: string | null;
  ageRating?: string;
}

export function PlayerPage() {
  const { type = 'movie', id = '0' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const language = useSettingsStore((s) => s.language);
  const routeState = (location.state ?? {}) as PlayerRouteState;

  const mediaType: MediaType = type === 'tv' ? 'tv' : type === 'anime' ? 'anime' : 'movie';
  const numericId = Number(id) || 0;
  const title = routeState.title ?? 'FX Movie Player';
  const ageRating = routeState.ageRating ?? '13+';
  const [season, setSeason] = useState(() => Math.max(1, Number(routeState.season) || 1));
  const [episode, setEpisode] = useState(() => Math.max(1, Number(routeState.episode) || 1));
  const initialSeasonRef = useRef(season);
  const initialEpisodeRef = useRef(episode);

  const { progressMap, ratingsMap, setMediaRating, flushProgressNow, recordPlayerEvent } =
    useMediaStore();

  const initialStartAtRef = useRef<number | undefined>(
    typeof routeState.startAt === 'number' && routeState.startAt >= 5
      ? Math.floor(routeState.startAt)
      : getSavedStartTime(progressMap, mediaType, id, season, episode),
  );
  const initialUserRatingRef = useRef<MediaRatingValue>(
    ratingsMap[`${mediaType}:${numericId}`] ?? null,
  );

  const [embedUrl, setEmbedUrl] = useState<string>('');
  const [streamOrigin, setStreamOrigin] = useState<string>('');
  const [offlinePlayback, setOfflinePlayback] = useState<{
    url: string;
    streamType: 'dash' | 'hls';
    audioLabel?: string;
    subtitles: Array<{ language: string; languageCode: string; url: string }>;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Mode Offline Electron vs Streaming Online via backend-fx-developer
  useEffect(() => {
    let active = true;
    setErrorMsg(null);
    setOfflinePlayback(null);

    if (routeState.offline && routeState.mediaKey) {
      getDesktopOfflinePlaybackUrl(routeState.mediaKey)
        .then((res) => {
          if (!active) return;
          if (!res) {
            setErrorMsg('Berkas offline tidak ditemukan di perangkat.');
            return;
          }
          const metaAudio = (res.meta as { audioTrack?: { lang?: string; label?: string } | null } | undefined)?.audioTrack;
          const code = String(metaAudio?.lang || '').toLowerCase();
          const audioLabel =
            code.startsWith('id') || !code
              ? 'Indonesia (Default)'
              : `${metaAudio?.label || code.toUpperCase()} (Default)`;
          setOfflinePlayback({
            url: res.url,
            streamType: res.streamType,
            audioLabel,
            subtitles: res.subtitles,
          });
        })
        .catch(() => {
          if (!active) return;
          setErrorMsg('Gagal membuka pemutar offline.');
        });
      return () => {
        active = false;
      };
    }

    fetchFxEmbedUrl({
      mediaType,
      id,
      season: initialSeasonRef.current,
      episode: initialEpisodeRef.current,
      startAt: initialStartAtRef.current,
      lang: language,
      title,
      rating: ageRating,
      userRating: initialUserRatingRef.current,
    })
      .then((res) => {
        if (!active) return;
        setEmbedUrl(res.embedUrl);
        setStreamOrigin(res.streamOrigin);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat server pemutar video.');
      });
    return () => {
      active = false;
    };
  }, [routeState.offline, routeState.mediaKey, mediaType, id, language, title, ageRating]);

  useEffect(() => {
    return () => {
      flushProgressNow();
    };
  }, [flushProgressNow]);

  useEffect(() => {
    const onBeforeUnload = () => flushProgressNow();
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', onBeforeUnload);
    };
  }, [flushProgressNow]);

  const handleExit = useCallback(() => {
    flushProgressNow();
    if (window.fxDesktop?.setFullScreen && isFullscreen) {
      void window.fxDesktop.setFullScreen(false);
    }
    navigate(-1);
  }, [flushProgressNow, isFullscreen, navigate]);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    if (window.fxDesktop?.onFullScreenChanged) {
      void window.fxDesktop.getFullScreen().then(setIsFullscreen);
      cleanup = window.fxDesktop.onFullScreenChanged(setIsFullscreen);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (window.fxDesktop?.setFullScreen && isFullscreen) {
          void window.fxDesktop.setFullScreen(false);
        } else {
          handleExit();
        }
      } else if (e.key === 'f' || e.key === 'F11') {
        e.preventDefault();
        if (window.fxDesktop?.setFullScreen) {
          void window.fxDesktop.setFullScreen(!isFullscreen);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      cleanup?.();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen, handleExit]);

  const handlePlayerEvent = useCallback(
    (event: VidlinkPlayerEventData) => {
      recordPlayerEvent(event, {
        id: numericId,
        mediaType,
        title,
        posterPath: routeState.posterPath ?? null,
        backdropPath: routeState.backdropPath ?? null,
        season,
        episode,
        expectedDurationSec:
          routeState.runtimeMinutes && routeState.runtimeMinutes > 0
            ? routeState.runtimeMinutes * 60
            : undefined,
      });
    },
    [
      recordPlayerEvent,
      numericId,
      mediaType,
      title,
      routeState.posterPath,
      routeState.backdropPath,
      routeState.runtimeMinutes,
      season,
      episode,
    ],
  );

  const handleRatingChange = useCallback(
    (rating: MediaRatingValue) => {
      if (numericId > 0) {
        setMediaRating(mediaType, numericId, rating);
      }
    },
    [setMediaRating, mediaType, numericId],
  );

  if (errorMsg) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-black px-6 text-center text-white">
        <p className="text-lg font-bold">{errorMsg}</p>
        <button
          type="button"
          onClick={handleExit}
          className="rounded-md bg-[#E50914] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#f40612] cursor-pointer"
        >
          Kembali
        </button>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-black text-white">
      {offlinePlayback ? (
        <OfflinePlayer
          url={offlinePlayback.url}
          streamType={offlinePlayback.streamType}
          title={title}
          subtitleLabel={mediaType !== 'movie' ? `S${season}:E${episode} · Episode ${episode}` : undefined}
          audioLabel={offlinePlayback.audioLabel}
          subtitles={offlinePlayback.subtitles}
          startAt={initialStartAtRef.current}
          initialUserRating={initialUserRatingRef.current}
          onRatingChange={handleRatingChange}
          onExit={handleExit}
          onProgress={(cur, dur) => {
            handlePlayerEvent({
              event: 'timeupdate',
              currentTime: cur,
              duration: dur,
              mtmdbId: numericId,
              mediaType: mediaType === 'movie' ? 'movie' : 'tv',
              season,
              episode,
            });
          }}
        />
      ) : embedUrl ? (
        <VidlinkPlayer
          url={embedUrl}
          streamOrigin={streamOrigin}
          title={title}
          onPlayerEvent={handlePlayerEvent}
          onRequestExit={handleExit}
          onRatingChange={handleRatingChange}
          onNextEpisode={(ns, ne) => {
            setSeason(ns);
            setEpisode(ne);
          }}
        />
      ) : null}
    </div>
  );
}
