import { Info, Play } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { getTmdbImageUrl } from '@/services/tmdb';
import { useSettingsStore, useT } from '@/store/settingsStore';
import type { MediaItem } from '@/types';

export function HeroBanner({ items }: { items: MediaItem[] }) {
  const navigate = useNavigate();
  const t = useT();
  const autoRotate = useSettingsStore((s) => s.heroAutoRotate);

  const slides = items.slice(0, 10);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!autoRotate || slides.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [autoRotate, slides.length]);

  const current = slides[index] ?? slides[0];
  if (!current) return null;

  const backdrop = getTmdbImageUrl(current.backdropPath || current.posterPath, 'w1280');

  return (
    <section className="mx-auto max-w-[1720px] px-5 pt-16 lg:px-8">
      {/* Framed rounded widescreen Netflix Desktop billboard card */}
      <div className="relative aspect-[21/9] min-h-[420px] max-h-[620px] w-full overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl">
        {backdrop ? (
          <img
            key={current.id}
            src={backdrop}
            alt={current.title}
            className="h-full w-full object-cover object-center transition-all duration-700"
          />
        ) : null}

        {/* Subtle cinematic gradients */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/85 via-black/35 to-transparent" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/25" />

        {/* Small crimson F badge top-left (like Netflix N mark) */}
        <div className="absolute left-7 top-6">
          <BrandFMark size={24} />
        </div>

        {/* Bottom content */}
        <div className="absolute inset-x-0 bottom-0 flex flex-col justify-end gap-4 p-7 sm:p-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3.5">
            <h1 className="text-3xl font-black tracking-tight text-white drop-shadow-xl sm:text-5xl lg:text-6xl">
              {current.title}
            </h1>

            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-zinc-200 sm:text-sm">
              <span>{current.mediaType === 'tv' ? t.detail.seriesLabel : t.detail.movieLabel}</span>
              <span className="text-zinc-400">•</span>
              <span>{current.year}</span>
              {current.voteAverage > 0 ? (
                <>
                  <span className="text-zinc-400">•</span>
                  <span className="text-amber-400">★ {current.voteAverage.toFixed(1)}</span>
                </>
              ) : null}
              <span className="text-zinc-400">•</span>
              <span className="rounded border border-white/30 px-1.5 py-0.5 text-[10px]">
                {current.adult ? '18+' : '13+'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  navigate(`/player/${current.mediaType}/${current.id}`, {
                    state: {
                      title: current.title,
                      posterPath: current.posterPath,
                      backdropPath: current.backdropPath,
                    },
                  })
                }
                className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-7 text-sm font-bold text-black shadow-lg transition hover:bg-zinc-200 cursor-pointer"
              >
                <Play className="h-4.5 w-4.5 fill-black" />
                {t.home.play}
              </button>

              <button
                type="button"
                onClick={() => navigate(`/detail/${current.mediaType}/${current.id}`)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-zinc-600/65 px-6 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-zinc-500/80 cursor-pointer"
              >
                <Info className="h-4.5 w-4.5" />
                {t.home.detail}
              </button>
            </div>
          </div>

          {/* Bottom-right Netflix rank / carousel indicator pill */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-black/60 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
              <span className="rounded bg-[#E50914] px-1.5 py-0.5 text-[10px] font-black">
                TOP 10
              </span>
              <span>Trending No. {index + 1}</span>
            </span>

            {slides.length > 1 ? (
              <div className="flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-2 backdrop-blur-md">
                {slides.map((s, idx) => (
                  <button
                    key={`${s.mediaType}-${s.id}`}
                    type="button"
                    onClick={() => setIndex(idx)}
                    aria-label={s.title}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === index ? 'w-5 bg-[#E50914]' : 'w-1.5 bg-white/40 hover:bg-white/75'
                    }`}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
