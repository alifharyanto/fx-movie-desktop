import { ChevronLeft, ChevronRight } from 'lucide-react';
import React, { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getTmdbImageUrl } from '@/services/tmdb';
import { useSettingsStore } from '@/store/settingsStore';
import type { MediaItem } from '@/types';

export function Top10Shelf({
  title,
  items,
}: {
  title: string;
  items: MediaItem[];
}) {
  const navigate = useNavigate();
  const rowRef = useRef<HTMLDivElement | null>(null);
  const theme = useSettingsStore((s) => s.theme);
  const isLight = theme === 'light';

  if (!items || items.length === 0) return null;

  const scroll = (dir: -1 | 1) => {
    rowRef.current?.scrollBy({ left: dir * 680, behavior: 'smooth' });
  };

  return (
    <section className="group/shelf relative space-y-3">
      <div className="flex items-center gap-2.5 px-6 lg:px-10">
        <span className="rounded bg-[#E50914] px-2 py-0.5 text-[11px] font-extrabold tracking-wider text-white">
          TOP 10
        </span>
        <h2
          className={`text-lg font-bold tracking-tight ${
            isLight ? 'text-zinc-900' : 'text-white'
          }`}
        >
          {title}
        </h2>
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => scroll(-1)}
          aria-label="Geser kiri"
          className="absolute left-2 top-1/2 z-20 hidden h-28 w-10 -translate-y-1/2 items-center justify-center rounded-lg bg-black/65 text-white opacity-0 backdrop-blur-sm transition-opacity hover:bg-black/85 group-hover/shelf:flex group-hover/shelf:opacity-100 cursor-pointer"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>

        <div
          ref={rowRef}
          className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto overflow-y-hidden px-5 pb-3 select-none lg:px-8"
        >
          {items.slice(0, 10).map((item, idx) => {
            const img = getTmdbImageUrl(item.posterPath || item.backdropPath, 'w342');
            return (
              <button
                key={`${item.mediaType}-${item.id}`}
                type="button"
                draggable={false}
                onClick={() => navigate(`/detail/${item.mediaType}/${item.id}`)}
                className="group/card relative flex shrink-0 snap-start items-end select-none transition-transform duration-200 hover:brightness-110 cursor-pointer"
              >
                <span
                  className="pointer-events-none select-none text-[116px] font-black leading-[0.82] tracking-tighter text-black"
                  style={{
                    WebkitTextStroke: isLight ? '3px #27272a' : '3px #71717a',
                    color: isLight ? '#f4f4f5' : '#09090b',
                    marginRight: -16,
                  }}
                >
                  {idx + 1}
                </span>
                <div className="relative z-10 h-[210px] w-[142px] overflow-hidden rounded-md bg-zinc-900 shadow-xl">
                  {img ? (
                    <img
                      src={img}
                      alt={item.title}
                      draggable={false}
                      loading="lazy"
                      className="h-full w-full select-none object-cover"
                    />
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => scroll(1)}
          aria-label="Geser kanan"
          className="absolute right-2 top-1/2 z-20 hidden h-28 w-10 -translate-y-1/2 items-center justify-center rounded-lg bg-black/65 text-white opacity-0 backdrop-blur-sm transition-opacity hover:bg-black/85 group-hover/shelf:flex group-hover/shelf:opacity-100 cursor-pointer"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>
    </section>
  );
}
