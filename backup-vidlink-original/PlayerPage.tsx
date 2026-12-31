import { ArrowLeft, Maximize, Minimize, Play } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { VidlinkPlayer } from '@/components/player/VidlinkPlayer';
import {
  buildVidlinkUrl,
  formatPlaybackTime,
  getSavedStartTime,
} from '@/services/vidlink';
import { useMediaStore } from '@/store/mediaStore';
import { useT } from '@/store/settingsStore';
import type { MediaType, VidlinkPlayerEventData, VidlinkProgressMap } from '@/types';

interface PlayerRouteState {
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
  const t = useT();
  const routeState = (location.state ?? {}) as PlayerRouteState;

  const mediaType: MediaType = type === 'tv' ? 'tv' : type === 'anime' ? 'anime' : 'movie';
  const numericId = Number(id) || 0;
  const title = routeState.title ?? 'FX Movie Player';
  const ageRating = routeState.ageRating ?? '13+';
  const [season, setSeason] = useState(() => Math.max(1, Number(routeState.season) || 1));
  const [episode, setEpisode] = useState(() => Math.max(1, Number(routeState.episode) || 1));
  const initialSeasonRef = useRef(season);
  const initialEpisodeRef = useRef(episode);

  const { progressMap, mergeVidlinkProgress, flushProgressNow, recordPlayerEvent } =
    useMediaStore();

  const initialStartAtRef = useRef<number | undefined>(
    typeof routeState.startAt === 'number' && routeState.startAt >= 5
      ? Math.floor(routeState.startAt)
      : getSavedStartTime(progressMap, mediaType, id, initialSeasonRef.current, initialEpisodeRef.current),
  );

  const initialProgressJsonRef = useRef<string>(JSON.stringify(progressMap));
  const [overlayVisible, setOverlayVisible] = useState(true);
  const [showInitialRating, setShowInitialRating] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [resumeToast, setResumeToast] = useState(
    Boolean(initialStartAtRef.current && initialStartAtRef.current >= 5),
  );
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const embedUrl = useMemo(
    () =>
      buildVidlinkUrl({
        mediaType,
        id,
        season: initialSeasonRef.current,
        episode: initialEpisodeRef.current,
        nextButton: mediaType !== 'movie',
        startAt: initialStartAtRef.current,
      }),
    [mediaType, id],
  );

  const scheduleHide = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => setOverlayVisible(false), 5000);
  }, []);

  const revealOverlay = useCallback(() => {
    setOverlayVisible(true);
    scheduleHide();
  }, [scheduleHide]);

  useEffect(() => {
    scheduleHide();
    const ratingTimer = setTimeout(() => {
      setShowInitialRating(false);
      setResumeToast(false);
    }, 4200);
    return () => {
      clearTimeout(ratingTimer);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      // Pastikan progres terakhir langsung tersimpan ke backend saat keluar dari player
      flushProgressNow();
    };
  }, [scheduleHide, flushProgressNow]);

  useEffect(() => {
    const onBeforeUnload = () => flushProgressNow();
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', onBeforeUnload);
    };
  }, [flushProgressNow]);

  // Auto-fullscreen listener via Electron IPC + Esc key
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
          navigate(-1);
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
  }, [isFullscreen, navigate]);

  const handleMediaData = useCallback(
    (data: VidlinkProgressMap) => {
      mergeVidlinkProgress(data);
      const entry = data[String(id)];
      if (entry && mediaType !== 'movie') {
        const nextSeason = Number(entry.last_season_watched);
        const nextEpisode = Number(entry.last_episode_watched);
        if (Number.isFinite(nextSeason) && nextSeason >= 1 && nextSeason !== season) {
          setSeason(Math.floor(nextSeason));
        }
        if (Number.isFinite(nextEpisode) && nextEpisode >= 1 && nextEpisode !== episode) {
          setEpisode(Math.floor(nextEpisode));
          revealOverlay();
        }
      }
    },
    [mergeVidlinkProgress, id, mediaType, season, episode, revealOverlay],
  );

  const handlePlayerEvent = useCallback(
    (event: VidlinkPlayerEventData) => {
      let currentSeason = season;
      let currentEpisode = episode;
      if (mediaType !== 'movie') {
        if (typeof event.season === 'number' && event.season >= 1 && event.season !== season) {
          currentSeason = Math.floor(event.season);
          setSeason(currentSeason);
        }
        if (typeof event.episode === 'number' && event.episode >= 1 && event.episode !== episode) {
          currentEpisode = Math.floor(event.episode);
          setEpisode(currentEpisode);
        }
      }

      recordPlayerEvent(event, {
        id: numericId,
        mediaType,
        title,
        posterPath: routeState.posterPath ?? null,
        backdropPath: routeState.backdropPath ?? null,
        season: currentSeason,
        episode: currentEpisode,
        expectedDurationSec:
          routeState.runtimeMinutes && routeState.runtimeMinutes > 0
            ? routeState.runtimeMinutes * 60
            : undefined,
      });

      if (event.event === 'pause' || event.event === 'seeked' || event.event === 'play') {
        revealOverlay();
      }
    },
    [
      recordPlayerEvent,
      numericId,
      mediaType,
      title,
      routeState.posterPath,
      routeState.backdropPath,
      season,
      episode,
      revealOverlay,
    ],
  );

  const toggleFullscreen = async () => {
    if (window.fxDesktop?.setFullScreen) {
      const next = await window.fxDesktop.setFullScreen(!isFullscreen);
      setIsFullscreen(next);
    } else if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-black text-white"
      onMouseMove={revealOverlay}
    >
      <VidlinkPlayer
        url={embedUrl}
        title={title}
        startAt={initialStartAtRef.current}
        initialProgressJson={initialProgressJsonRef.current}
        onMediaData={handleMediaData}
        onPlayerEvent={handlePlayerEvent}
        onUserInteraction={revealOverlay}
      />

      {/* Top Overlay (auto-hide 5s) */}
      <div
        className={`pointer-events-none fixed inset-x-0 top-0 z-30 bg-gradient-to-b from-black/80 to-transparent px-6 py-5 transition-opacity duration-300 ${
          overlayVisible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="pointer-events-auto flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (window.fxDesktop?.setFullScreen && isFullscreen) {
                  void window.fxDesktop.setFullScreen(false);
                }
                navigate(-1);
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white hover:bg-black/85 cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <p className="text-base font-bold drop-shadow">{title}</p>
              {mediaType !== 'movie' ? (
                <p className="text-xs text-zinc-300">
                  {mediaType === 'tv' ? `S${season}: E${episode}` : `Episode ${episode}`}
                </p>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white hover:bg-black/85 cursor-pointer"
            title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
          >
            {isFullscreen ? <Minimize className="h-4.5 w-4.5" /> : <Maximize className="h-4.5 w-4.5" />}
          </button>
        </div>
      </div>

      {/* Netflix Animated Content Rating Badge (1x on entry) */}
      {showInitialRating ? (
        <div className="pointer-events-none fixed left-6 top-20 z-30 flex items-center gap-2.5 animate-in fade-in duration-500">
          <div className="h-10 w-1 rounded-full bg-[#E50914]" />
          <div className="rounded bg-black/65 px-3 py-1.5 backdrop-blur-sm">
            <p className="text-base font-extrabold leading-tight">{ageRating}</p>
            <p className="text-[11px] text-zinc-300">{t.player.ratingHint}</p>
          </div>
        </div>
      ) : null}

      {/* Resume toast */}
      {resumeToast && initialStartAtRef.current ? (
        <div className="pointer-events-none fixed bottom-8 right-8 z-30 flex items-center gap-2 rounded-lg border border-white/20 bg-black/75 px-3.5 py-2 text-xs font-semibold">
          <Play className="h-3.5 w-3.5 fill-white" />
          <span>
            {t.player.resumingFrom} {formatPlaybackTime(initialStartAtRef.current)}
          </span>
        </div>
      ) : null}
    </div>
  );
}
