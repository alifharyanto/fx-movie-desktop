import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Play,
  Plus,
  ThumbsUp,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { InlineTrailerPlayer } from '@/components/player/InlineTrailerPlayer';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { fetchTmdbDetail, getTmdbImageUrl } from '@/services/tmdb';
import { getEntryProgressStats } from '@/services/vidlink';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore } from '@/store/settingsStore';
import type { MediaItem } from '@/types';

const trailerKeyCache = new Map<string, string | null>();

interface HoverState {
  item: MediaItem;
  left: number;
  top: number;
}

export function PosterShelf({
  title,
  items,
}: {
  title: string;
  items: MediaItem[];
}) {
  const navigate = useNavigate();
  const shelfRef = useRef<HTMLDivElement | null>(null);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const theme = useSettingsStore((s) => s.theme);
  const isLight = theme === 'light';

  const { watchlist, likedKeys, progressMap, toggleWatchlist, toggleLike } = useMediaStore();
  const [hover, setHover] = useState<HoverState | null>(null);
  const [popupShown, setPopupShown] = useState(false);
  const [previewTrailerKey, setPreviewTrailerKey] = useState<string | null>(null);
  const [trailerIsPlaying, setTrailerIsPlaying] = useState(false);

  useEffect(() => {
    setTrailerIsPlaying(false);
    if (!hover || !popupShown) {
      setPreviewTrailerKey(null);
      return;
    }
    const cacheKey = `${hover.item.mediaType}:${hover.item.id}`;
    if (trailerKeyCache.has(cacheKey)) {
      setPreviewTrailerKey(trailerKeyCache.get(cacheKey) ?? null);
      return;
    }
    let active = true;
    const reqType = hover.item.mediaType === 'anime' ? 'tv' : hover.item.mediaType;
    fetchTmdbDetail(reqType, hover.item.id)
      .then((detail) => {
        const yt =
          detail.videos?.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.key) ??
          detail.videos?.find((v) => v.site === 'YouTube' && v.key);
        const key = yt?.key ?? null;
        trailerKeyCache.set(cacheKey, key);
        if (active) setPreviewTrailerKey(key);
      })
      .catch(() => {
        trailerKeyCache.set(cacheKey, null);
      });
    return () => {
      active = false;
    };
  }, [hover, popupShown]);

  if (!items || items.length === 0) return null;

  const POPOVER_W = 368;

  const clearTimers = () => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scroll = (dir: -1 | 1) => {
    clearTimers();
    setPopupShown(false);
    setHover(null);
    if (!rowRef.current) return;
    rowRef.current.scrollBy({ left: dir * 760, behavior: 'smooth' });
  };

  const handleEnterCard = (item: MediaItem, el: HTMLElement) => {
    clearTimers();
    const shelfEl = shelfRef.current;
    if (!shelfEl) return;
    const cardRect = el.getBoundingClientRect();
    const shelfRect = shelfEl.getBoundingClientRect();

    // Posisikan tepat di tengah kartu lalu jepit ke batas kiri/kanan rak agar tidak pernah kepotong!
    const rawCenterX = cardRect.left - shelfRect.left + cardRect.width / 2;
    const minLeft = 20;
    const maxLeft = Math.max(minLeft, shelfRect.width - POPOVER_W - 20);
    const left = Math.min(maxLeft, Math.max(minLeft, rawCenterX - POPOVER_W / 2));
    const top = cardRect.top - shelfRect.top + cardRect.height / 2;

    // Tunggu ~1 detik saat cursor diam di kartu baru munculkan popup dengan animasi halus
    openTimerRef.current = setTimeout(() => {
      setHover({ item, left, top });
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setPopupShown(true));
      });
    }, 950);
  };

  const handleLeaveCard = () => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    scheduleClose();
  };

  const scheduleClose = () => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setPopupShown(false);
      setTimeout(() => setHover(null), 180);
    }, 100);
  };

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (hover) setPopupShown(true);
  };

  const hoveredKey = hover ? `${hover.item.mediaType}:${hover.item.id}` : '';
  const hoveredImg = hover
    ? getTmdbImageUrl(hover.item.backdropPath || hover.item.posterPath, 'w500')
    : null;
  const hoveredInList = hover
    ? watchlist.some((x) => x.id === hover.item.id && x.mediaType === hover.item.mediaType)
    : false;
  const hoveredLiked = hover ? likedKeys.includes(hoveredKey) : false;
  const hoveredEntry = hover ? progressMap[String(hover.item.id)] : undefined;
  const hoveredStats = hoveredEntry ? getEntryProgressStats(hoveredEntry) : null;
  const watchedMins = hoveredStats ? Math.floor(hoveredStats.watched / 60) : 0;
  const durMins = hoveredStats ? Math.floor(hoveredStats.duration / 60) : 0;
  const pct = hoveredStats ? hoveredStats.percent : 0;

  return (
    <section
      ref={shelfRef}
      className={`group/shelf relative space-y-2.5 ${hover ? 'z-40' : 'z-10'}`}
      onMouseLeave={scheduleClose}
    >
      <h2
        className={`px-5 text-base font-bold tracking-tight sm:text-lg lg:px-8 ${
          isLight ? 'text-zinc-900' : 'text-white'
        }`}
      >
        {title}
      </h2>

      <div className="relative">
        <button
          type="button"
          onClick={() => scroll(-1)}
          aria-label="Geser kiri"
          className="absolute left-1 top-1/2 z-30 hidden h-28 w-10 -translate-y-1/2 items-center justify-center rounded-lg bg-black/75 text-white opacity-0 backdrop-blur-sm transition-opacity hover:bg-black/95 group-hover/shelf:flex group-hover/shelf:opacity-100 cursor-pointer"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>

        <div
          ref={rowRef}
          onScroll={() => {
            clearTimers();
            setPopupShown(false);
            setHover(null);
          }}
          className="no-scrollbar flex gap-2.5 overflow-x-auto px-5 pb-1 lg:px-8"
        >
          {items.map((item) => {
            const key = `${item.mediaType}:${item.id}`;
            const img = getTmdbImageUrl(item.backdropPath || item.posterPath, 'w500');

            return (
              <div
                key={key}
                onMouseEnter={(e) => handleEnterCard(item, e.currentTarget)}
                onMouseLeave={handleLeaveCard}
                className="w-[224px] shrink-0 sm:w-[244px]"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/detail/${item.mediaType}/${item.id}`)}
                  className="relative block aspect-video w-full overflow-hidden rounded-lg bg-zinc-900 text-left cursor-pointer"
                >
                  {img ? (
                    <img
                      src={img}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent px-3 pb-2.5 pt-8">
                    <p className="line-clamp-1 text-xs font-bold text-white drop-shadow">
                      {item.title}
                    </p>
                  </div>
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => scroll(1)}
          aria-label="Geser kanan"
          className="absolute right-1 top-1/2 z-30 hidden h-28 w-10 -translate-y-1/2 items-center justify-center rounded-lg bg-black/75 text-white opacity-0 backdrop-blur-sm transition-opacity hover:bg-black/95 group-hover/shelf:flex group-hover/shelf:opacity-100 cursor-pointer"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>

      {/* Hover Preview Popover dengan delay ~1 detik & animasi scale/fade halus */}
      {hover ? (
        <div
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          style={{
            left: hover.left,
            top: hover.top,
            width: POPOVER_W,
            opacity: popupShown ? 1 : 0,
            transform: popupShown
              ? 'translateY(-50%) scale(1)'
              : 'translateY(-50%) scale(0.86)',
            transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
            transformOrigin: 'center center',
          }}
          className={`absolute z-50 overflow-hidden rounded-xl border shadow-2xl ${
            isLight
              ? 'border-zinc-300 bg-white text-zinc-900'
              : 'border-white/15 bg-[#18181b] text-white'
          }`}
        >
          <div
            onClick={() => navigate(`/detail/${hover.item.mediaType}/${hover.item.id}`)}
            className="relative aspect-video w-full overflow-hidden bg-zinc-900 cursor-pointer"
          >
            {previewTrailerKey ? (
              <InlineTrailerPlayer
                key={previewTrailerKey}
                videoKey={previewTrailerKey}
                paused={false}
                defaultMuted
                startAtEpicMiddle
                minimalHoverMode
                onPlayingChange={setTrailerIsPlaying}
              />
            ) : null}

            {/* Cover backdrop tetap menutup selama YouTube buffering/paused agar icon YT tidak pernah terlihat! */}
            {hoveredImg ? (
              <img
                src={hoveredImg}
                alt={hover.item.title}
                className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
                  previewTrailerKey && trailerIsPlaying ? 'opacity-0' : 'opacity-100'
                }`}
              />
            ) : null}

            {/* Small crimson F badge ala Netflix N di pojok kanan atas preview */}
            <div className="pointer-events-none absolute right-3.5 top-3 z-10">
              <BrandFMark size={20} />
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/30 to-transparent px-4 pb-3 pt-10 text-left">
              <p className="line-clamp-1 text-base font-extrabold text-white drop-shadow">
                {hover.item.title}
              </p>
            </div>
          </div>

          <div className="space-y-3.5 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/player/${hover.item.mediaType}/${hover.item.id}`, {
                      state: {
                        title: hover.item.title,
                        posterPath: hover.item.posterPath,
                        backdropPath: hover.item.backdropPath,
                      },
                    })
                  }
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black transition hover:bg-zinc-200 cursor-pointer"
                  title="Putar"
                >
                  <Play className="ml-0.5 h-4.5 w-4.5 fill-black" />
                </button>

                <button
                  type="button"
                  onClick={() => toggleWatchlist(hover.item)}
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition cursor-pointer ${
                    hoveredInList
                      ? 'border-[#E50914] bg-[#E50914]/20 text-[#E50914]'
                      : 'border-zinc-500 hover:border-white'
                  }`}
                  title="Daftar Saya"
                >
                  {hoveredInList ? <Check className="h-4.5 w-4.5" /> : <Plus className="h-4.5 w-4.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => toggleLike(hover.item.mediaType, hover.item.id)}
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition cursor-pointer ${
                    hoveredLiked
                      ? 'border-[#E50914] bg-[#E50914]/20 text-[#E50914]'
                      : 'border-zinc-500 hover:border-white'
                  }`}
                  title="Suka"
                >
                  <ThumbsUp className={`h-4 w-4 ${hoveredLiked ? 'fill-[#E50914]' : ''}`} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => navigate(`/detail/${hover.item.mediaType}/${hover.item.id}`)}
                className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-zinc-500 transition hover:border-white cursor-pointer"
                title="Info Selengkapnya"
              >
                <ChevronDown className="h-4.5 w-4.5" />
              </button>
            </div>

            {watchedMins >= 1 && durMins > 0 ? (
              <div className="flex items-center gap-3 pt-0.5">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-700">
                  <div className="h-full bg-[#E50914]" style={{ width: `${pct}%` }} />
                </div>
                <span className="shrink-0 text-xs font-medium text-zinc-300">
                  {watchedMins} dari {durMins}m
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 text-xs text-zinc-400">
                <span>{hover.item.year}</span>
                {hover.item.voteAverage > 0 ? (
                  <span className="text-amber-400">★ {hover.item.voteAverage.toFixed(1)}</span>
                ) : null}
                <span className="rounded border border-zinc-600 px-1.5 py-0.5 text-[10px]">HD</span>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
