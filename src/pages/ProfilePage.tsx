import {
  Download,
  Heart,
  Info,
  LogOut,
  MoreVertical,
  Play,
  Settings,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getTmdbImageUrl } from '@/services/tmdb';
import { getEntryProgressStats, getSavedStartTime } from '@/services/vidlink';
import { useAuthStore } from '@/store/authStore';
import { useMediaStore, type MediaRating } from '@/store/mediaStore';
import { useSettingsStore, useT } from '@/store/settingsStore';
import type { MediaType } from '@/types';

interface SheetTarget {
  id: number;
  mediaType: MediaType;
  title: string;
  source: 'continue' | 'watchlist';
}

export function ProfilePage() {
  const navigate = useNavigate();
  const t = useT();
  const theme = useSettingsStore((s) => s.theme);
  const isLight = theme === 'light';

  const { user, logoutSession } = useAuthStore();
  const {
    progressMap,
    watchlist,
    likedKeys,
    ratingsMap,
    trending,
    removeProgressItem,
    removeFromWatchlist,
    setMediaRating,
  } = useMediaStore();

  const [sheet, setSheet] = useState<SheetTarget | null>(null);

  const continueList = useMemo(
    () =>
      Object.values(progressMap)
        .filter((e) => e && e.id && (e.progress?.watched ?? 0) >= 5)
        .sort((a, b) => (b.last_updated ?? 0) - (a.last_updated ?? 0)),
    [progressMap],
  );

  const likedItems = useMemo(() => {
    const pool = [...trending, ...watchlist];
    return likedKeys
      .map((k) => {
        const [mType, idStr] = k.split(':');
        return pool.find((x) => x.mediaType === mType && String(x.id) === idStr);
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [likedKeys, trending, watchlist]);

  const currentRating: MediaRating | null = sheet
    ? ratingsMap[`${sheet.mediaType}:${sheet.id}`] ?? null
    : null;

  return (
    <div
      className={`min-h-screen px-6 pb-20 pt-24 lg:px-10 ${
        isLight ? 'bg-[#f4f4f7] text-zinc-950' : 'bg-black text-white'
      }`}
    >
      <div className="mx-auto max-w-[1280px] space-y-10">
        {/* Centered Profile Header (My Netflix style) */}
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-24 w-24 items-center justify-center rounded-xl bg-[#E50914] text-3xl font-black text-white shadow-xl">
            {(user.name || 'FX').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">{user.name}</h1>
            <p className={`text-sm ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              {user.email}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {window.fxDesktop?.isElectron ? (
              <button
                type="button"
                onClick={() => navigate('/downloads')}
                className={`fx-glass-surface inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                  isLight
                    ? 'border-zinc-300 bg-white hover:bg-zinc-100'
                    : 'border-white/15 bg-zinc-900 hover:bg-zinc-800'
                }`}
              >
                <Download className="h-4 w-4" />
                Unduhan
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className={`fx-glass-surface inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                isLight
                  ? 'border-zinc-300 bg-white hover:bg-zinc-100'
                  : 'border-white/15 bg-zinc-900 hover:bg-zinc-800'
              }`}
            >
              <Settings className="h-4 w-4" />
              {t.profile.settings}
            </button>
            <button
              type="button"
              onClick={() => void logoutSession()}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold text-red-400 transition cursor-pointer ${
                isLight
                  ? 'border-red-200 bg-red-50 hover:bg-red-100'
                  : 'border-red-500/30 bg-red-500/10 hover:bg-red-500/20'
              }`}
            >
              <LogOut className="h-4 w-4" />
              {t.profile.logout}
            </button>
          </div>
        </div>

        {/* Lanjutkan Carousel */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t.profile.continueRow}</h2>
          {continueList.length === 0 ? (
            <p className="text-sm text-zinc-500">{t.profile.emptyHistory}</p>
          ) : (
            <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
              {continueList.map((entry) => {
                const img = getTmdbImageUrl(entry.poster_path || entry.backdrop_path, 'w342');
                const { percent: pct } = getEntryProgressStats(entry);
                return (
                  <div
                    key={`${entry.type}-${entry.id}`}
                    className={`w-[152px] shrink-0 overflow-hidden rounded-lg border ${
                      isLight ? 'border-zinc-200 bg-white' : 'border-white/10 bg-[#14141a]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const s = Number(entry.last_season_watched) || 1;
                        const e = Number(entry.last_episode_watched) || 1;
                        navigate(`/player/${entry.type}/${entry.id}`, {
                          state: {
                            title: entry.title,
                            season: s,
                            episode: e,
                            startAt: getSavedStartTime(progressMap, entry.type, entry.id, s, e),
                            posterPath: entry.poster_path,
                            backdropPath: entry.backdrop_path,
                          },
                        });
                      }}
                      className="relative block aspect-[2/3] w-full bg-zinc-900 cursor-pointer"
                    >
                      {img ? <img src={img} alt={entry.title} className="h-full w-full object-cover" /> : null}
                      <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-black/50 text-white">
                          <Play className="ml-0.5 h-5 w-5 fill-white" />
                        </span>
                      </div>
                    </button>
                    <div className="h-1 w-full bg-white/15">
                      <div className="h-full bg-[#E50914]" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex items-center justify-around py-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/detail/${entry.type}/${entry.id}`)}
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                        title="Info"
                      >
                        <Info className="h-4.5 w-4.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSheet({
                            id: entry.id,
                            mediaType: entry.type,
                            title: entry.title,
                            source: 'continue',
                          })
                        }
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                        title="Opsi"
                      >
                        <MoreVertical className="h-4.5 w-4.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Daftar Saya Carousel */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t.profile.myList}</h2>
          {watchlist.length === 0 ? (
            <p className="text-sm text-zinc-500">{t.profile.emptyMyList}</p>
          ) : (
            <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
              {watchlist.map((item) => {
                const img = getTmdbImageUrl(item.posterPath || item.backdropPath, 'w342');
                return (
                  <div
                    key={`${item.mediaType}-${item.id}`}
                    className={`w-[152px] shrink-0 overflow-hidden rounded-lg border ${
                      isLight ? 'border-zinc-200 bg-white' : 'border-white/10 bg-[#14141a]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => navigate(`/detail/${item.mediaType}/${item.id}`)}
                      className="block aspect-[2/3] w-full bg-zinc-900 cursor-pointer"
                    >
                      {img ? <img src={img} alt={item.title} className="h-full w-full object-cover" /> : null}
                    </button>
                    <div className="flex items-center justify-around py-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/detail/${item.mediaType}/${item.id}`)}
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                      >
                        <Info className="h-4.5 w-4.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSheet({
                            id: item.id,
                            mediaType: item.mediaType,
                            title: item.title,
                            source: 'watchlist',
                          })
                        }
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                      >
                        <MoreVertical className="h-4.5 w-4.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Disukai */}
        {likedItems.length > 0 ? (
          <section className="space-y-3">
            <h2 className="text-lg font-bold">{t.profile.likedRow}</h2>
            <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
              {likedItems.map((item) => {
                const img = getTmdbImageUrl(item.posterPath || item.backdropPath, 'w342');
                return (
                  <button
                    key={`${item.mediaType}-${item.id}`}
                    type="button"
                    onClick={() => navigate(`/detail/${item.mediaType}/${item.id}`)}
                    className="w-[144px] shrink-0 overflow-hidden rounded-lg bg-zinc-900 transition hover:scale-105 cursor-pointer"
                  >
                    <div className="aspect-[2/3]">
                      {img ? <img src={img} alt={item.title} className="h-full w-full object-cover" /> : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}
      </div>

      {/* Action Modal Sheet (Netflix ⋮ menu) */}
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
                  setMediaRating(
                    sheet.mediaType,
                    sheet.id,
                    currentRating === 'dislike' ? null : 'dislike',
                  );
                  setSheet(null);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-white/10 cursor-pointer"
              >
                <ThumbsDown className={`h-4.5 w-4.5 ${currentRating === 'dislike' ? 'text-[#E50914]' : ''}`} />
                {t.profile.notForMe}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMediaRating(sheet.mediaType, sheet.id, currentRating === 'like' ? null : 'like');
                  setSheet(null);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-white/10 cursor-pointer"
              >
                <ThumbsUp className={`h-4.5 w-4.5 ${currentRating === 'like' ? 'text-[#E50914]' : ''}`} />
                {t.profile.like}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMediaRating(sheet.mediaType, sheet.id, currentRating === 'love' ? null : 'love');
                  setSheet(null);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-white/10 cursor-pointer"
              >
                <Heart className={`h-4.5 w-4.5 ${currentRating === 'love' ? 'fill-[#E50914] text-[#E50914]' : ''}`} />
                {t.profile.love}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (sheet.source === 'continue') removeProgressItem(sheet.id);
                  else removeFromWatchlist(sheet.mediaType, sheet.id);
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
