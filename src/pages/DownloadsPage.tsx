import { ArrowLeft, Check, ChevronRight, HardDrive, Pencil, Play, Settings, Trash2, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  cancelDesktopOfflineDownload,
  formatBytesCompact,
  isOfflineDownloadSupportedDesktop,
  listDesktopOfflineDownloads,
  removeDesktopOfflineDownload,
  subscribeDesktopOfflineProgress,
} from '@/services/offlineDownload';
import { getTmdbImageUrl } from '@/services/tmdb';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore } from '@/store/settingsStore';
import type { OfflineDownloadProgress, OfflineDownloadRecord } from '@/types/electron';

function formatEpisodeTag(
  mediaType?: string | null,
  season?: number | null,
  episode?: number | null,
  mediaKey?: string,
): string | null {
  if (season && episode && (mediaType === 'tv' || mediaType === 'anime')) {
    return `S${season}:EP${episode}`;
  }
  if (mediaKey) {
    const match = mediaKey.match(/^tv:\d+:s(\d+)e(\d+)$/i);
    if (match) return `S${match[1]}:EP${match[2]}`;
  }
  return null;
}

function PieProgressIcon({ percent }: { percent: number }) {
  const clamped = Math.max(2, Math.min(100, percent));
  const angle = (clamped / 100) * Math.PI * 2 - Math.PI / 2;
  const x = 12 + 9.5 * Math.cos(angle);
  const y = 12 + 9.5 * Math.sin(angle);
  const large = clamped > 50 ? 1 : 0;
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-white">
      <circle cx="12" cy="12" r="10" fill="none" stroke="rgba(255,255,255,0.38)" strokeWidth="1.6" />
      <path
        d={clamped >= 99.5 ? 'M12 2 A10 10 0 1 1 11.99 2 Z' : `M12 12 L12 2.5 A9.5 9.5 0 ${large} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`}
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function DownloadsPage() {
  const navigate = useNavigate();
  const isLight = useSettingsStore((s) => s.theme === 'light');
  const trending = useMediaStore((s) => s.trending);
  const popularMovies = useMediaStore((s) => s.popularMovies);
  const isSupported = isOfflineDownloadSupportedDesktop();

  const [items, setItems] = useState<OfflineDownloadRecord[]>([]);
  const [activeProgress, setActiveProgress] = useState<Record<string, OfflineDownloadProgress>>({});
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didHoldRef = useRef(false);

  const refresh = () => {
    void listDesktopOfflineDownloads().then(setItems);
  };

  useEffect(() => {
    if (!isSupported) return;
    refresh();
    return subscribeDesktopOfflineProgress((prog) => {
      setActiveProgress((prev) => {
        const next = { ...prev };
        if (prog.status === 'downloading') {
          next[prog.mediaKey] = prog;
        } else {
          delete next[prog.mediaKey];
          if (prog.status === 'completed') refresh();
        }
        return next;
      });
    });
  }, [isSupported]);

  const promoPosters = useMemo(() => {
    const pool = [...trending, ...popularMovies].filter((m) => m.posterPath);
    return pool.slice(0, 3);
  }, [trending, popularMovies]);

  const totalSelectedBytes = useMemo(() => {
    return items
      .filter((x) => selectedKeys.includes(x.mediaKey))
      .reduce((acc, x) => acc + (x.sizeBytes || 0), 0);
  }, [items, selectedKeys]);

  const totalStorageBytes = useMemo(
    () => items.reduce((acc, x) => acc + (x.sizeBytes || 0), 0),
    [items],
  );

  const toggleSelect = (mediaKey: string) => {
    setSelectedKeys((prev) =>
      prev.includes(mediaKey) ? prev.filter((k) => k !== mediaKey) : [...prev, mediaKey],
    );
  };

  const enterSelectionWith = (mediaKey: string) => {
    setSelectionMode(true);
    setSelectedKeys((prev) => (prev.includes(mediaKey) ? prev : [...prev, mediaKey]));
  };

  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedKeys([]);
  };

  const deleteSelected = async () => {
    if (selectedKeys.length === 0) return;
    for (const key of selectedKeys) {
      await removeDesktopOfflineDownload(key);
    }
    exitSelection();
    refresh();
  };

  if (!isSupported) {
    return (
      <div className="mx-auto max-w-3xl px-6 pb-16 pt-28 text-center">
        <HardDrive className="mx-auto h-12 w-12 text-zinc-500" />
        <h1 className="mt-4 text-2xl font-extrabold">Unduhan Offline Tidak Tersedia di Web</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Gunakan aplikasi FX Movie Desktop (.exe) atau Android untuk mengunduh dan menonton offline.
        </p>
      </div>
    );
  }

  const activeEntries = Object.values(activeProgress);

  return (
    <div className="mx-auto min-h-screen max-w-4xl px-6 pb-20 pt-20">
      {/* Netflix-style Header / Blue Selection Bar (Screenshot 4 & 5) */}
      {selectionMode ? (
        <div className="mb-6 flex h-14 items-center justify-between rounded-lg bg-[#3B66F5] px-4 text-white shadow-lg">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={exitSelection}
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
              aria-label="Batalkan pilihan"
            >
              <X className="h-5 w-5" />
            </button>
            <span className="text-base font-bold">
              {selectedKeys.length} ({formatBytesCompact(totalSelectedBytes)})
            </span>
          </div>
          <button
            type="button"
            onClick={() => void deleteSelected()}
            disabled={selectedKeys.length === 0}
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 disabled:opacity-40 cursor-pointer"
            aria-label="Hapus unduhan terpilih"
            title="Hapus terpilih"
          >
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      ) : (
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 cursor-pointer"
              aria-label="Kembali"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="text-2xl font-extrabold tracking-tight">Unduhan</h1>
          </div>
          {items.length > 0 ? (
            <button
              type="button"
              onClick={() => setSelectionMode(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 cursor-pointer"
              aria-label="Kelola unduhan"
              title="Pilih & hapus unduhan"
            >
              <Pencil className="h-4.5 w-4.5" />
            </button>
          ) : null}
        </div>
      )}

      {/* Compact storage info row */}
      <div className="mb-6 flex items-center gap-2.5 text-sm text-zinc-300">
        <Settings className="h-4.5 w-4.5 text-zinc-400" />
        <span className="font-semibold">Penyimpanan Offline</span>
        <span className="text-xs text-zinc-500">
          • {items.length} tayangan • {formatBytesCompact(totalStorageBytes)}
        </span>
      </div>

      {/* Active Downloads (Screenshot 4) */}
      {activeEntries.length > 0 ? (
        <div className="mb-4 space-y-2">
          {activeEntries.map((prog) => {
            const epTag = formatEpisodeTag(null, null, null, prog.mediaKey);
            const fallbackLabel = epTag ? `Serial ${epTag}` : prog.mediaKey;
            return (
              <div
                key={prog.mediaKey}
                className={`flex items-center gap-4 rounded-lg px-2 py-2.5 ${
                  isLight ? 'bg-zinc-100' : 'hover:bg-white/5'
                }`}
              >
                <div className="relative h-[74px] w-[132px] shrink-0 overflow-hidden rounded bg-zinc-900 flex items-center justify-center">
                  <Play className="h-7 w-7 text-white/60" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{fallbackLabel}</p>
                  <p className="mt-1 text-xs font-semibold text-white">
                    Mengunduh: {prog.percent ?? 0}%
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {formatBytesCompact(prog.bytes ?? 0)} • {prog.completed ?? 0}/{prog.total ?? 0} segmen
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Batalkan unduhan yang sedang berjalan?')) {
                      void cancelDesktopOfflineDownload(prog.mediaKey);
                    }
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10 cursor-pointer"
                  title="Batalkan unduhan"
                >
                  <PieProgressIcon percent={prog.percent ?? 0} />
                </button>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Completed Downloads List (Long press / hold / right-click to select & delete) */}
      {items.length > 0 ? (
        <div className="space-y-1.5">
          {items.map((item) => {
            const isSelected = selectedKeys.includes(item.mediaKey);
            const epTag = formatEpisodeTag(item.mediaType, item.season, item.episode, item.mediaKey);
            return (
              <div
                key={item.mediaKey}
                onContextMenu={(e) => {
                  e.preventDefault();
                  enterSelectionWith(item.mediaKey);
                }}
                onPointerDown={() => {
                  didHoldRef.current = false;
                  holdTimerRef.current = setTimeout(() => {
                    didHoldRef.current = true;
                    enterSelectionWith(item.mediaKey);
                  }, 420);
                }}
                onPointerUp={() => {
                  if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
                }}
                onPointerLeave={() => {
                  if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
                }}
                onClick={() => {
                  if (didHoldRef.current) {
                    didHoldRef.current = false;
                    return;
                  }
                  if (selectionMode) {
                    toggleSelect(item.mediaKey);
                    return;
                  }
                  navigate(`/player/${item.mediaType}/${item.id}`, {
                    state: {
                      offline: true,
                      mediaKey: item.mediaKey,
                      title: item.title,
                      season: item.season ?? 1,
                      episode: item.episode ?? 1,
                      posterPath: item.posterUrl,
                      backdropPath: item.backdropUrl,
                    },
                  });
                }}
                className={`flex items-center gap-4 rounded-lg px-2 py-2.5 transition cursor-pointer select-none ${
                  isSelected
                    ? 'bg-[#3B66F5]/18'
                    : isLight
                      ? 'hover:bg-zinc-200/70'
                      : 'hover:bg-white/5'
                }`}
              >
                <div className="relative h-[74px] w-[132px] shrink-0 overflow-hidden rounded bg-zinc-900">
                  {item.backdropUrl || item.posterUrl ? (
                    <img
                      src={item.backdropUrl || item.posterUrl || ''}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/80 bg-black/45">
                      <Play className="ml-0.5 h-5 w-5 fill-white text-white" />
                    </div>
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{item.title}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
                    {epTag ? (
                      <span className="rounded bg-[#2C2C36] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white">
                        {epTag}
                      </span>
                    ) : null}
                    <span>
                      {item.quality?.height ? `${item.quality.height}p` : 'HD'} |{' '}
                      {formatBytesCompact(item.sizeBytes)}
                    </span>
                  </div>
                </div>

                {selectionMode ? (
                  <div
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border-2 transition ${
                      isSelected
                        ? 'border-white bg-white text-black'
                        : 'border-zinc-400 bg-transparent'
                    }`}
                  >
                    {isSelected ? <Check className="h-4 w-4 stroke-[3]" /> : null}
                  </div>
                ) : (
                  <ChevronRight className="h-5 w-5 shrink-0 text-zinc-500" />
                )}
              </div>
            );
          })}
          {!selectionMode ? (
            <p className="pt-2 text-xs text-zinc-500">
              Tahan (atau klik kanan) tayangan untuk memilih & menghapus unduhan.
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Netflix Promo / Empty Section with 3 tilted posters (Screenshot 2 & 5) */}
      <div className="mt-10 border-t border-white/10 pt-10 text-center">
        <h2 className="text-xl font-extrabold">Film dan serial selalu siap ditonton</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
          Unduh tayangan favoritmu dari halaman detail agar bisa ditonton offline kapan saja tanpa koneksi internet.
        </p>

        <div className="relative mx-auto my-8 flex h-44 w-72 items-center justify-center">
          <div className="absolute h-36 w-36 rounded-full bg-white/10" />
          {promoPosters[0]?.posterPath ? (
            <img
              src={getTmdbImageUrl(promoPosters[0].posterPath, 'w342') || ''}
              alt=""
              className="absolute left-6 h-36 w-24 -rotate-12 rounded-md object-cover shadow-xl"
            />
          ) : null}
          {promoPosters[2]?.posterPath ? (
            <img
              src={getTmdbImageUrl(promoPosters[2].posterPath, 'w342') || ''}
              alt=""
              className="absolute right-6 h-36 w-24 rotate-12 rounded-md object-cover shadow-xl"
            />
          ) : null}
          {promoPosters[1]?.posterPath ? (
            <img
              src={getTmdbImageUrl(promoPosters[1].posterPath, 'w342') || ''}
              alt=""
              className="relative z-10 h-40 w-28 rounded-md object-cover shadow-2xl"
            />
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => navigate('/search')}
          className="rounded-md bg-[#262629] px-6 py-3 text-sm font-bold text-white hover:bg-[#323236] cursor-pointer"
        >
          Cari Tayangan untuk Diunduh
        </button>
      </div>
    </div>
  );
}
