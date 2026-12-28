import { Loader2 } from 'lucide-react';
import React, { useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getTmdbImageUrl } from '@/services/tmdb';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore, useT } from '@/store/settingsStore';

const QUICK_SUGGESTIONS = [
  'Indonesia Movie',
  'Drakor',
  'Horror',
  'Action',
  'Anime',
  'Thriller',
  'Komedi',
  'Romansa',
  'Fiksi Ilmiah',
  'Misteri',
];

export function SearchPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const t = useT();
  const theme = useSettingsStore((s) => s.theme);
  const isLight = theme === 'light';

  const {
    recommendedList,
    searchResults,
    isSearching,
    loadRecommended,
    searchMedia,
    clearSearch,
  } = useMediaStore();

  const query = searchParams.get('q') ?? '';
  const trimmed = query.trim();

  useEffect(() => {
    if (recommendedList.length === 0) {
      void loadRecommended();
    }
  }, [recommendedList.length, loadRecommended]);

  useEffect(() => {
    if (!trimmed) {
      clearSearch();
      return;
    }
    const timer = setTimeout(() => {
      void searchMedia(trimmed);
    }, 260);
    return () => clearTimeout(timer);
  }, [trimmed, searchMedia, clearSearch]);

  const displayed = trimmed ? searchResults : recommendedList;

  const suggestionPills = useMemo(() => {
    if (trimmed && searchResults.length > 0) {
      return Array.from(new Set(searchResults.slice(0, 10).map((r) => r.title)));
    }
    return QUICK_SUGGESTIONS;
  }, [trimmed, searchResults]);

  return (
    <div
      className={`min-h-screen px-5 pb-20 pt-22 lg:px-8 ${
        isLight ? 'bg-[#f4f4f7] text-zinc-950' : 'bg-[#0b0b0b] text-white'
      }`}
    >
      <div className="mx-auto max-w-[1720px] space-y-6">
        {/* Netflix Desktop exact "Lainnya untuk ditelusuri:" suggestion pills (search bar ada di Header!) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className={`text-xs font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              Lainnya untuk ditelusuri:
            </p>
            {isSearching ? <Loader2 className="h-4 w-4 animate-spin text-[#E50914]" /> : null}
          </div>

          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {suggestionPills.map((pill) => {
              const active = trimmed.toLowerCase() === pill.toLowerCase();
              return (
                <button
                  key={pill}
                  type="button"
                  onClick={() => setSearchParams({ q: pill }, { replace: true })}
                  className={`shrink-0 rounded-lg border px-4 py-2 text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'border-white bg-white text-black'
                      : isLight
                        ? 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100'
                        : 'border-white/15 bg-[#1b1b1f] text-zinc-200 hover:bg-[#2c2c34]'
                  }`}
                >
                  {pill}
                </button>
              );
            })}
          </div>
        </div>

        {displayed.length === 0 && !isSearching ? (
          <div className="rounded-2xl border border-dashed border-zinc-700 py-20 text-center">
            <p className="text-lg font-semibold">{t.search.emptyTitle}</p>
            <p className="mt-1 text-sm text-zinc-400">{t.search.emptySub}</p>
          </div>
        ) : (
          /* Clean 6-column 16:9 Netflix Desktop Grid */
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {displayed.map((item) => {
              const img = getTmdbImageUrl(item.backdropPath || item.posterPath, 'w500');
              return (
                <button
                  key={`${item.mediaType}-${item.id}`}
                  type="button"
                  onClick={() => navigate(`/detail/${item.mediaType}/${item.id}`)}
                  className="group relative aspect-video overflow-hidden rounded-lg bg-zinc-900 text-left transition-transform duration-200 hover:z-10 hover:scale-[1.06] cursor-pointer"
                >
                  {img ? (
                    <img
                      src={img}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent p-2.5">
                    <p className="line-clamp-1 text-xs font-bold text-white drop-shadow">
                      {item.title}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
