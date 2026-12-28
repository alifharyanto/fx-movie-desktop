import {
  Heart,
  Info,
  Loader2,
  MoreVertical,
  Play,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { HeroBanner } from '@/components/layout/HeroBanner';
import { PosterShelf } from '@/components/layout/PosterShelf';
import { Top10Shelf } from '@/components/layout/Top10Shelf';
import { getTmdbImageUrl } from '@/services/tmdb';
import { getEntryProgressStats, getSavedStartTime } from '@/services/vidlink';
import { useMediaStore, type MediaRating } from '@/store/mediaStore';
import { useSettingsStore, useT } from '@/store/settingsStore';
import type { ContentFilter, MediaType } from '@/types';

const GENRE_LABELS: Record<string, { id: string; en: string }> = {
  drama: { id: 'Drama', en: 'Drama' },
  horror: { id: 'Horror', en: 'Horror' },
  thriller: { id: 'Thriller', en: 'Thriller' },
  action: { id: 'Aksi', en: 'Action' },
  comedy: { id: 'Komedi', en: 'Comedy' },
  romance: { id: 'Romansa', en: 'Romance' },
  adventure: { id: 'Petualangan', en: 'Adventure' },
  scifi: { id: 'Fiksi Ilmiah', en: 'Sci-Fi' },
  animation: { id: 'Animasi', en: 'Animation' },
  crime: { id: 'Kriminal', en: 'Crime' },
  mystery: { id: 'Misteri', en: 'Mystery' },
  documentary: { id: 'Dokumenter', en: 'Documentary' },
};

export function HomePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const t = useT();
  const language = useSettingsStore((s) => s.language);
  const theme = useSettingsStore((s) => s.theme);
  const isLight = theme === 'light';

  const tabParam = searchParams.get('tab');
  const filter: ContentFilter =
    tabParam === 'movie' ||
    tabParam === 'tv' ||
    tabParam === 'anime' ||
    tabParam === 'indonesia' ||
    tabParam === 'family'
      ? tabParam
      : 'all';

  const {
    isLoadingCatalog,
    catalogError,
    trending,
    popularIndonesia,
    popularMovies,
    popularTv,
    topSeries,
    anime,
    indonesian,
    family,
    shelves,
    progressMap,
    ratingsMap,
    removeProgressItem,
    setMediaRating,
    loadCatalog,
  } = useMediaStore();

  const [sheet, setSheet] = useState<{
    id: number;
    mediaType: MediaType;
    title: string;
  } | null>(null);

  const continueItems = useMemo(() => {
    return Object.values(progressMap)
      .filter((e) => e && e.id && (e.progress?.watched ?? 0) >= 5)
      .sort((a, b) => (b.last_updated ?? 0) - (a.last_updated ?? 0))
      .slice(0, 12);
  }, [progressMap]);

  const heroPool = useMemo(() => {
    if (filter === 'movie') return popularMovies;
    if (filter === 'tv') return popularTv;
    if (filter === 'anime') return anime;
    if (filter === 'indonesia') return indonesian;
    if (filter === 'family') return family;
    return trending;
  }, [filter, trending, popularMovies, popularTv, anime, indonesian, family]);

  const activeRating: MediaRating | null = sheet
    ? ratingsMap[`${sheet.mediaType}:${sheet.id}`] ?? null
    : null;

  if (isLoadingCatalog && trending.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0b0b0b]">
        <Loader2 className="h-8 w-8 animate-spin text-[#E50914]" />
        <p className="text-sm text-zinc-400">Memuat katalog film...</p>
      </div>
    );
  }

  if (catalogError && trending.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg font-bold">Gagal memuat katalog</p>
        <p className="max-w-md text-sm text-zinc-400">{catalogError}</p>
        <button
          type="button"
          onClick={() => void loadCatalog()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#E50914] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#c80812] cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          Coba Lagi
        </button>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen pb-20 ${
        isLight ? 'bg-[#f4f4f7] text-zinc-950' : 'bg-[#0b0b0b] text-white'
      }`}
    >
      <HeroBanner items={heroPool.length > 0 ? heroPool : trending} />

      <div className="mx-auto max-w-[1720px] space-y-8 pt-8">
        {/* Lanjutkan Menonton — Card IDENTIK dengan Profile (poster 2:3 + Play + bar merah + (i) | ⋮) */}
        {continueItems.length > 0 ? (
          <section className="space-y-3">
            <h2
              className={`px-5 text-base font-bold tracking-tight sm:text-lg lg:px-8 ${
                isLight ? 'text-zinc-900' : 'text-white'
              }`}
            >
              {t.home.continueWatching}
            </h2>
            <div className="no-scrollbar flex gap-3 overflow-x-auto px-5 pb-2 lg:px-8">
              {continueItems.map((entry) => {
                const img = getTmdbImageUrl(entry.poster_path || entry.backdrop_path, 'w342');
                const { percent: pct } = getEntryProgressStats(entry);
                const s = Number(entry.last_season_watched) || 1;
                const e = Number(entry.last_episode_watched) || 1;

                return (
                  <div
                    key={`${entry.type}-${entry.id}`}
                    className={`w-[152px] shrink-0 overflow-hidden rounded-lg border ${
                      isLight ? 'border-zinc-200 bg-white' : 'border-white/10 bg-[#18181b]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/player/${entry.type}/${entry.id}`, {
                          state: {
                            title: entry.title,
                            season: s,
                            episode: e,
                            startAt: getSavedStartTime(progressMap, entry.type, entry.id, s, e),
                            posterPath: entry.poster_path,
                            backdropPath: entry.backdrop_path,
                          },
                        })
                      }
                      className="relative block aspect-[2/3] w-full bg-zinc-900 cursor-pointer"
                    >
                      {img ? (
                        <img src={img} alt={entry.title} className="h-full w-full object-cover" />
                      ) : null}
                      <div className="absolute inset-0 flex items-center justify-center bg-black/25 transition hover:bg-black/40">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-black/55 text-white">
                          <Play className="ml-0.5 h-5 w-5 fill-white" />
                        </span>
                      </div>
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
                        <div className="h-full bg-[#E50914]" style={{ width: `${pct}%` }} />
                      </div>
                    </button>

                    {/* Footer bar persis Profile & Netflix: (i) Info | ⋮ Menu */}
                    <div
                      className={`flex items-center justify-around py-2 ${
                        isLight ? 'bg-zinc-100' : 'bg-[#1a1a1f]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => navigate(`/detail/${entry.type}/${entry.id}`)}
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                        title="Info"
                      >
                        <Info className="h-4 w-4" />
                      </button>
                      <div className={`h-4 w-px ${isLight ? 'bg-zinc-300' : 'bg-white/15'}`} />
                      <button
                        type="button"
                        onClick={() =>
                          setSheet({ id: entry.id, mediaType: entry.type, title: entry.title })
                        }
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                        title="Opsi"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {filter === 'all' ? (
          <>
            <Top10Shelf title={t.home.popularId} items={popularIndonesia} />
            {shelves.map((shelf) => (
              <PosterShelf key={shelf.key} title={shelf.title} items={shelf.items} />
            ))}
          </>
        ) : (
          <>
            <PosterShelf
              title={
                filter === 'movie'
                  ? t.home.movies
                  : filter === 'tv'
                    ? t.home.series
                    : t.home.anime
              }
              items={heroPool}
            />
            <PosterShelf title={t.home.popularId} items={popularIndonesia} />
          </>
        )}
      </div>

      {/* Action Modal Sheet (⋮ menu) */}
      {sheet ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setSheet(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#1c1c22] p-5 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="truncate text-base font-bold">{sheet.title}</h3>
              <button
                type="button"
                onClick={() => setSheet(null)}
                className="rounded-full p-1 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-1 text-sm">
              <button
                type="button"
                onClick={() => {
                  const target = sheet;
                  setSheet(null);
                  navigate(`/detail/${target.mediaType}/${target.id}`);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-white/10 cursor-pointer"
              >
                <Info className="h-4.5 w-4.5" />
                {t.profile.episodesAndInfo}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMediaRating(sheet.mediaType, sheet.id, activeRating === 'dislike' ? null : 'dislike');
                  setSheet(null);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-white/10 cursor-pointer"
              >
                <ThumbsDown className={`h-4.5 w-4.5 ${activeRating === 'dislike' ? 'text-[#E50914]' : ''}`} />
                {t.profile.notForMe}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMediaRating(sheet.mediaType, sheet.id, activeRating === 'like' ? null : 'like');
                  setSheet(null);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-white/10 cursor-pointer"
              >
                <ThumbsUp className={`h-4.5 w-4.5 ${activeRating === 'like' ? 'text-[#E50914]' : ''}`} />
                {t.profile.like}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMediaRating(sheet.mediaType, sheet.id, activeRating === 'love' ? null : 'love');
                  setSheet(null);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-white/10 cursor-pointer"
              >
                <Heart className={`h-4.5 w-4.5 ${activeRating === 'love' ? 'fill-[#E50914] text-[#E50914]' : ''}`} />
                {t.profile.love}
              </button>
              <button
                type="button"
                onClick={() => {
                  removeProgressItem(sheet.id);
                  setSheet(null);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-red-400 hover:bg-red-500/15 cursor-pointer"
              >
                <Trash2 className="h-4.5 w-4.5" />
                {t.profile.removeFromRow}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
