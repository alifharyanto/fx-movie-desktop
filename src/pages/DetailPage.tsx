import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Download,
  HardDrive,
  Info,
  Loader2,
  Play,
  Plus,
  ThumbsUp,
  Volume2,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { InlineTrailerPlayer } from '@/components/player/InlineTrailerPlayer';
import { buildCreditsDisplayMeta } from '@/lib/creditsMeta';
import { checkFxStreamAvailability } from '@/services/fxStream';
import {
  isOfflineDownloadSupportedDesktop,
  listDesktopOfflineDownloads,
  startDesktopOfflineDownload,
  subscribeDesktopOfflineProgress,
} from '@/services/offlineDownload';
import {
  fetchTmdbDetail,
  fetchTmdbSeasonEpisodes,
  formatRuntimeMinutes,
  getTmdbImageUrl,
} from '@/services/tmdb';
import { formatRemainingMinutes, getSavedStartTime } from '@/services/vidlink';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore, useT } from '@/store/settingsStore';
import type { EpisodeItem, MediaDetail, MediaType } from '@/types';

function PieProgressIcon({ percent, className = 'h-5 w-5' }: { percent: number; className?: string }) {
  const rad = (Math.max(2, Math.min(100, percent)) / 100) * Math.PI * 2 - Math.PI / 2;
  const x = 12 + 9 * Math.cos(rad);
  const y = 12 + 9 * Math.sin(rad);
  const largeArc = percent > 50 ? 1 : 0;
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`}>
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.8" />
      <path
        d={`M12 12 L12 3 A9 9 0 ${largeArc} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`}
        fill="currentColor"
      />
    </svg>
  );
}

export function DetailPage() {
  const { type = 'movie', id = '0' } = useParams();
  const navigate = useNavigate();
  const t = useT();
  const language = useSettingsStore((s) => s.language);
  const isEn = language === 'en';
  const theme = useSettingsStore((s) => s.theme);
  const isLight = theme === 'light';

  const mediaType: MediaType = type === 'tv' ? 'tv' : type === 'anime' ? 'anime' : 'movie';
  const numericId = Number(id) || 0;
  const isEpisodic = mediaType === 'tv' || mediaType === 'anime';

  const {
    progressMap,
    watchlist,
    likedKeys,
    trending,
    toggleWatchlist,
    toggleLike,
    syncFromServer,
  } = useMediaStore();

  useEffect(() => {
    void syncFromServer();
  }, [syncFromServer, numericId]);

  const [detail, setDetail] = useState<MediaDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [episodes, setEpisodes] = useState<EpisodeItem[]>([]);
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);
  const [castModalOpen, setCastModalOpen] = useState(false);
  const [selectedTrailerKey, setSelectedTrailerKey] = useState('');
  const [trailerPausedByScroll, setTrailerPausedByScroll] = useState(false);
  const [activeTab, setActiveTab] = useState<'episodes' | 'similar' | 'trailers'>(
    isEpisodic ? 'episodes' : 'similar',
  );

  useEffect(() => {
    window.scrollTo({ top: 0 });
    setActiveTab(isEpisodic ? 'episodes' : 'similar');
    setSelectedTrailerKey('');
    setTrailerPausedByScroll(false);
  }, [mediaType, numericId, isEpisodic]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (y > 260) setTrailerPausedByScroll(true);
      else if (y < 180) setTrailerPausedByScroll(false);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchTmdbDetail(mediaType === 'anime' ? 'tv' : mediaType, numericId)
      .then((res) => {
        if (!active) return;
        setDetail(res);
        if (res.seasons.length > 0) setSelectedSeason(res.seasons[0].seasonNumber);
      })
      .catch(() => {
        if (active) setDetail(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mediaType, numericId]);

  useEffect(() => {
    if (mediaType !== 'tv' || !detail) return;
    let active = true;
    setLoadingEpisodes(true);
    fetchTmdbSeasonEpisodes(numericId, selectedSeason)
      .then((list) => {
        if (active) setEpisodes(list);
      })
      .catch(() => {
        if (active) setEpisodes([]);
      })
      .finally(() => {
        if (active) setLoadingEpisodes(false);
      });
    return () => {
      active = false;
    };
  }, [mediaType, numericId, selectedSeason, detail]);

  const progressEntry = progressMap[String(numericId)];
  const resumeSeason = Number(progressEntry?.last_season_watched) || selectedSeason || 1;
  const resumeEpisode = Number(progressEntry?.last_episode_watched) || 1;

  const activeProgress = useMemo(() => {
    if (!progressEntry) return null;
    const epKey = `s${resumeSeason}e${resumeEpisode}`;
    const raw =
      isEpisodic && progressEntry.show_progress?.[epKey]?.progress
        ? progressEntry.show_progress[epKey].progress
        : progressEntry.progress;
    if (!raw || raw.duration <= 0 || raw.watched < 5) return null;
    const ratio = Math.min(1, Math.max(0, raw.watched / raw.duration));
    return {
      percent: Math.round(ratio * 100),
      label: formatRemainingMinutes(raw.watched, raw.duration),
    };
  }, [progressEntry, isEpisodic, resumeSeason, resumeEpisode]);

  const trailerList = useMemo(
    () => (detail?.videos ?? []).filter((v) => v.site === 'YouTube' && v.key),
    [detail?.videos],
  );
  const trailerKey = useMemo(() => {
    if (selectedTrailerKey && trailerList.some((v) => v.key === selectedTrailerKey)) {
      return selectedTrailerKey;
    }
    return (trailerList.find((v) => v.type === 'Trailer') ?? trailerList[0])?.key ?? '';
  }, [selectedTrailerKey, trailerList]);

  const savedInWatchlist = watchlist.some(
    (x) => x.id === numericId && x.mediaType === mediaType,
  );
  const isLiked = likedKeys.includes(`${mediaType}:${numericId}`);
  const [availability, setAvailability] = useState<{
    available: boolean;
    reason?: string;
  }>({ available: true });

  useEffect(() => {
    if (!detail || !numericId) return;
    let active = true;
    setAvailability({ available: true });
    checkFxStreamAvailability({
      mediaType,
      id: numericId,
      season: selectedSeason || 1,
      episode: 1,
      releaseDate: detail.releaseDate,
    })
      .then((res) => {
        if (!active) return;
        setAvailability({ available: Boolean(res.available), reason: res.reason });
      })
      .catch(() => {
        // Jangan salah mengunci tombol jika backend sedang sibuk
      });
    return () => {
      active = false;
    };
  }, [detail, mediaType, numericId, selectedSeason]);

  const isAvailable = availability.available;
  const ageRating = detail?.contentRating?.trim() || (detail?.adult ? '18+' : '13+');

  // Offline download state per mediaKey (khusus Electron Desktop .exe, disembunyikan di desktop-web)
  const canUseOfflineDownload = isOfflineDownloadSupportedDesktop();
  const getMediaKeyFor = (seasonNum: number, episodeNum: number) =>
    mediaType === 'movie'
      ? `movie:${numericId}`
      : `tv:${numericId}:s${seasonNum}e${episodeNum}`;
  const downloadMediaKey = getMediaKeyFor(resumeSeason, resumeEpisode);
  const [downloadedKeys, setDownloadedKeys] = useState<Record<string, boolean>>({});
  const [downloadProgressMap, setDownloadProgressMap] = useState<Record<string, number>>({});
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const isDownloadedOffline = Boolean(downloadedKeys[downloadMediaKey]);
  const downloadPercent =
    typeof downloadProgressMap[downloadMediaKey] === 'number'
      ? downloadProgressMap[downloadMediaKey]
      : null;

  useEffect(() => {
    if (!canUseOfflineDownload || !numericId) return;
    let active = true;
    const prefix = mediaType === 'movie' ? `movie:${numericId}` : `tv:${numericId}:`;
    void listDesktopOfflineDownloads().then((list) => {
      if (!active) return;
      const map: Record<string, boolean> = {};
      for (const item of list) {
        if (item.mediaKey === prefix || item.mediaKey.startsWith(prefix)) {
          map[item.mediaKey] = true;
        }
      }
      setDownloadedKeys(map);
    });
    const unsub = subscribeDesktopOfflineProgress((prog) => {
      if (prog.mediaKey !== prefix && !prog.mediaKey.startsWith(prefix)) return;
      if (prog.status === 'downloading') {
        setDownloadProgressMap((prev) => ({ ...prev, [prog.mediaKey]: prog.percent ?? 0 }));
        setDownloadError(null);
      } else if (prog.status === 'completed') {
        setDownloadProgressMap((prev) => {
          const next = { ...prev };
          delete next[prog.mediaKey];
          return next;
        });
        setDownloadedKeys((prev) => ({ ...prev, [prog.mediaKey]: true }));
        setDownloadError(null);
      } else if (prog.status === 'cancelled') {
        setDownloadProgressMap((prev) => {
          const next = { ...prev };
          delete next[prog.mediaKey];
          return next;
        });
      } else if (prog.status === 'error') {
        setDownloadProgressMap((prev) => {
          const next = { ...prev };
          delete next[prog.mediaKey];
          return next;
        });
        setDownloadError(prog.error || 'Gagal mengunduh.');
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [canUseOfflineDownload, mediaType, numericId]);

  const handleToggleDownload = async (targetSeason = resumeSeason, targetEpisode = resumeEpisode) => {
    if (!detail || !canUseOfflineDownload) return;
    const targetKey = getMediaKeyFor(targetSeason, targetEpisode);
    if (typeof downloadProgressMap[targetKey] === 'number') {
      // Jangan langsung membatalkan saat tombol ditekan ulang; arahkan ke halaman Unduhan
      navigate('/downloads');
      return;
    }
    if (downloadedKeys[targetKey]) {
      navigate(`/player/${mediaType}/${detail.id}`, {
        state: {
          offline: true,
          mediaKey: targetKey,
          title: detail.title,
          season: targetSeason,
          episode: targetEpisode,
          posterPath: detail.posterPath,
          backdropPath: detail.backdropPath,
        },
      });
      return;
    }
    setDownloadError(null);
    setDownloadProgressMap((prev) => ({ ...prev, [targetKey]: 0 }));
    try {
      await startDesktopOfflineDownload({
        id: detail.id,
        mediaType: mediaType === 'movie' ? 'movie' : 'tv',
        season: targetSeason,
        episode: targetEpisode,
        title: detail.title,
        posterUrl: getTmdbImageUrl(detail.posterPath, 'w500'),
        backdropUrl: getTmdbImageUrl(detail.backdropPath, 'w780'),
        quality: '720p',
        lang: useSettingsStore.getState().language,
      });
    } catch (err) {
      setDownloadProgressMap((prev) => {
        const next = { ...prev };
        delete next[targetKey];
        return next;
      });
      setDownloadError(err instanceof Error ? err.message : 'Gagal memulai unduhan.');
    }
  };

  const mainEpisodeTag = isEpisodic ? ` S${resumeSeason}:E${resumeEpisode}` : '';

  const openPlayer = (opts?: { season?: number; episode?: number }) => {
    if (!detail || !isAvailable) return;
    setTrailerPausedByScroll(true);
    const s = opts?.season ?? (mediaType === 'tv' ? resumeSeason : 1);
    const e = opts?.episode ?? (isEpisodic ? resumeEpisode : 1);
    const startAt = getSavedStartTime(progressMap, mediaType, detail.id, s, e);
    const epRuntime =
      isEpisodic
        ? episodes.find((x) => x.seasonNumber === s && x.episodeNumber === e)?.runtime ?? null
        : detail.runtime ?? null;
    navigate(`/player/${mediaType}/${detail.id}`, {
      state: {
        title: detail.title,
        season: s,
        episode: e,
        startAt,
        runtimeMinutes: epRuntime,
        posterPath: detail.posterPath,
        backdropPath: detail.backdropPath,
        ageRating,
      },
    });
  };

  const similarItems = useMemo(() => {
    const recs = detail?.recommendations ?? [];
    if (recs.length > 0) return recs.slice(0, 12);
    return trending.filter((x) => x.id !== numericId).slice(0, 12);
  }, [detail?.recommendations, trending, numericId]);

  const creditsMeta = useMemo(
    () => (detail ? buildCreditsDisplayMeta(detail, ageRating, language) : null),
    [detail, ageRating, language],
  );

  if (loading && !detail) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black">
        <Loader2 className="h-8 w-8 animate-spin text-[#E50914]" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 pt-20">
        <p className="text-lg font-bold">Tayangan tidak ditemukan</p>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="rounded-lg bg-[#E50914] px-5 py-2 text-sm font-bold text-white cursor-pointer"
        >
          Kembali
        </button>
      </div>
    );
  }

  const backdrop = getTmdbImageUrl(detail.backdropPath || detail.posterPath, 'w1280');
  const runtimeLabel = formatRuntimeMinutes(detail.runtime);
  const castPreview =
    detail.cast.slice(0, 4).map((c) => c.name).join(', ') +
    (detail.cast.length > 4 ? '...' : '');

  return (
    <div
      className={`min-h-screen pb-24 pt-16 ${
        isLight ? 'bg-[#f4f4f7] text-zinc-950' : 'bg-[#07070a] text-white'
      }`}
    >
      <div className="mx-auto max-w-[1280px] px-6 py-6 lg:px-10">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className={`mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition cursor-pointer ${
            isLight
              ? 'text-zinc-700 hover:bg-zinc-200'
              : 'text-zinc-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali
        </button>

        {/* Widescreen Hero / Inline Trailer Stage */}
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
          <div className="relative aspect-video max-h-[540px] w-full bg-black">
            {trailerKey ? (
              <InlineTrailerPlayer
                key={trailerKey}
                videoKey={trailerKey}
                paused={trailerPausedByScroll}
              />
            ) : backdrop ? (
              <img src={backdrop} alt={detail.title} className="h-full w-full object-cover" />
            ) : null}
          </div>
        </div>

        {/* Metadata & CTA */}
        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              {detail.title}
            </h1>

            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              <span className={isLight ? 'text-zinc-600' : 'text-zinc-300'}>{detail.year}</span>
              <span className="rounded bg-zinc-700 px-2 py-0.5 text-white">{ageRating}</span>
              {mediaType === 'tv' && detail.numberOfEpisodes ? (
                <span className={isLight ? 'text-zinc-600' : 'text-zinc-300'}>
                  {detail.numberOfEpisodes} {t.detail.episodeLabel}
                </span>
              ) : runtimeLabel ? (
                <span className={isLight ? 'text-zinc-600' : 'text-zinc-300'}>{runtimeLabel}</span>
              ) : null}
              <span className="rounded border border-zinc-500 px-1.5 py-0.5 text-[10px]">HD</span>
              {detail.voteAverage > 0 ? (
                <span className="text-amber-400">★ {detail.voteAverage.toFixed(1)}</span>
              ) : null}
            </div>

            {isAvailable ? (
              <div className="max-w-md space-y-2.5">
                <button
                  type="button"
                  onClick={() => openPlayer()}
                  className={`flex h-12 w-full items-center justify-center gap-2.5 rounded-lg text-sm font-bold shadow transition cursor-pointer ${
                    isLight
                      ? 'bg-zinc-950 text-white hover:bg-zinc-800'
                      : 'bg-white text-black hover:bg-zinc-200'
                  }`}
                >
                  <Play className="h-5 w-5 fill-current" />
                  {mediaType === 'tv' && progressEntry?.last_episode_watched
                    ? `${t.detail.continuePrefix} S${resumeSeason}: E${resumeEpisode}`
                    : activeProgress
                      ? t.detail.continuePrefix
                      : t.detail.play}
                </button>

                {/* Tombol Unduh full-width tepat di bawah Putar (hanya Electron Desktop, bukan web) */}
                {canUseOfflineDownload ? (
                  <button
                    type="button"
                    onClick={() => void handleToggleDownload(resumeSeason, resumeEpisode)}
                    className={`fx-glass-surface flex h-12 w-full items-center justify-center gap-2.5 rounded-lg text-sm font-bold transition cursor-pointer ${
                      isLight
                        ? 'bg-zinc-200 text-zinc-900 hover:bg-zinc-300'
                        : 'bg-[#262629] text-white hover:bg-[#323236]'
                    }`}
                  >
                    {downloadPercent !== null ? (
                      <>
                        <PieProgressIcon percent={downloadPercent} className="h-5 w-5" />
                        <span>
                          {isEn ? `Downloading${mainEpisodeTag}` : `Mengunduh${mainEpisodeTag}`} ({downloadPercent}%)
                        </span>
                      </>
                    ) : isDownloadedOffline ? (
                      <>
                        <HardDrive className="h-5 w-5 text-emerald-400" />
                        <span>
                          {isEn ? `Downloaded${mainEpisodeTag} · Play Offline` : `Terunduh${mainEpisodeTag} · Putar Offline`}
                        </span>
                      </>
                    ) : (
                      <>
                        <Download className="h-5 w-5" />
                        <span>
                          {isEn ? `Download${mainEpisodeTag}` : `Unduh${mainEpisodeTag}`}
                        </span>
                      </>
                    )}
                  </button>
                ) : null}

                {downloadError ? (
                  <p className="text-xs font-medium text-red-400">{downloadError}</p>
                ) : null}

                {activeProgress ? (
                  <div className="flex items-center gap-3">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-700/60">
                      <div
                        className="h-full bg-[#E50914]"
                        style={{ width: `${activeProgress.percent}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium text-zinc-400">
                      {activeProgress.label}
                    </span>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="max-w-md space-y-2">
                <div className="flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-zinc-800 text-sm font-bold text-zinc-400">
                  <Clock className="h-4.5 w-4.5" />
                  {t.detail.unavailable}
                </div>
                <p className="text-xs text-zinc-400">{t.detail.unreleasedNote}</p>
              </div>
            )}

            <p className={`max-w-2xl text-sm leading-relaxed ${isLight ? 'text-zinc-700' : 'text-zinc-200'}`}>
              {detail.overview}
            </p>

            {/* Action buttons */}
            <div className="flex items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => toggleWatchlist(detail)}
                className={`flex flex-col items-center gap-1.5 rounded-lg px-4 py-2 transition cursor-pointer ${
                  isLight ? 'hover:bg-zinc-200' : 'hover:bg-white/10'
                }`}
              >
                {savedInWatchlist ? (
                  <Check className="h-6 w-6 text-[#E50914]" />
                ) : (
                  <Plus className="h-6 w-6" />
                )}
                <span className="text-xs font-medium text-zinc-400">
                  {savedInWatchlist ? t.detail.saved : t.detail.myList}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleLike(mediaType, numericId)}
                className={`flex flex-col items-center gap-1.5 rounded-lg px-4 py-2 transition cursor-pointer ${
                  isLight ? 'hover:bg-zinc-200' : 'hover:bg-white/10'
                }`}
              >
                <ThumbsUp
                  className={`h-6 w-6 ${isLiked ? 'fill-[#E50914] text-[#E50914]' : ''}`}
                />
                <span className="text-xs font-medium text-zinc-400">
                  {isLiked ? t.detail.liked : t.detail.like}
                </span>
              </button>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            {castPreview ? (
              <div>
                <span className="text-zinc-400">{t.detail.starring} </span>
                <button
                  type="button"
                  onClick={() => setCastModalOpen(true)}
                  className="text-left hover:underline cursor-pointer"
                >
                  {castPreview}{' '}
                  <span className="font-bold text-[#E50914]">{t.detail.more}</span>
                </button>
              </div>
            ) : null}
            {detail.genres.length > 0 ? (
              <div>
                <span className="text-zinc-400">Genre: </span>
                <span>{detail.genres.map((g) => g.name).join(', ')}</span>
              </div>
            ) : null}
            {detail.directors.length > 0 ? (
              <div>
                <span className="text-zinc-400">Sutradara: </span>
                <span>{detail.directors.join(', ')}</span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Tabs */}
        <div
          className={`mt-10 flex gap-6 border-t ${
            isLight ? 'border-zinc-300' : 'border-white/10'
          }`}
        >
          {isEpisodic ? (
            <button
              type="button"
              onClick={() => setActiveTab('episodes')}
              className={`border-t-4 py-3 text-sm font-bold transition cursor-pointer ${
                activeTab === 'episodes'
                  ? 'border-[#E50914]'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t.detail.episodes}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setActiveTab('similar')}
            className={`border-t-4 py-3 text-sm font-bold transition cursor-pointer ${
              activeTab === 'similar'
                ? 'border-[#E50914]'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {t.detail.moreLikeThis}
          </button>
          {trailerList.length > 0 ? (
            <button
              type="button"
              onClick={() => setActiveTab('trailers')}
              className={`border-t-4 py-3 text-sm font-bold transition cursor-pointer ${
                activeTab === 'trailers'
                  ? 'border-[#E50914]'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t.detail.trailers}
            </button>
          ) : null}
        </div>

        {/* Tab Contents */}
        <div className="pt-6">
          {isEpisodic && activeTab === 'episodes' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {detail.seasons.length > 1 ? (
                  <div className="flex flex-wrap gap-2">
                    {detail.seasons.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSeason(s.seasonNumber)}
                        className={`rounded-full border px-4 py-1.5 text-xs font-semibold cursor-pointer ${
                          selectedSeason === s.seasonNumber
                            ? 'border-[#E50914] bg-[#E50914] text-white'
                            : isLight
                              ? 'border-zinc-300 bg-white text-zinc-700'
                              : 'border-white/15 bg-zinc-900 text-zinc-300'
                        }`}
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                ) : (
                  <h3 className="text-base font-bold">{detail.title}</h3>
                )}
                <button
                  type="button"
                  onClick={() => setCastModalOpen(true)}
                  aria-label={isEn ? 'Title info & credits' : 'Info & kredit tayangan'}
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition cursor-pointer ${
                    isLight ? 'text-zinc-600 hover:bg-zinc-200' : 'text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  <Info className="h-5 w-5" />
                </button>
              </div>

              {loadingEpisodes ? (
                <div className="py-10 text-center">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#E50914]" />
                </div>
              ) : (
                <div className={`divide-y rounded-xl ${isLight ? 'divide-zinc-200' : 'divide-white/10'}`}>
                  {episodes.map((ep, idx) => {
                    const thumb = getTmdbImageUrl(ep.stillPath || detail.backdropPath, 'w500');
                    const isActiveEp =
                      ep.seasonNumber === resumeSeason && ep.episodeNumber === resumeEpisode;
                    const epKey = getMediaKeyFor(ep.seasonNumber, ep.episodeNumber);
                    const epPct =
                      typeof downloadProgressMap[epKey] === 'number'
                        ? downloadProgressMap[epKey]
                        : null;
                    const epDone = Boolean(downloadedKeys[epKey]);
                    const durText = ep.runtime
                      ? ep.runtime >= 60
                        ? `${Math.floor(ep.runtime / 60)}j ${ep.runtime % 60}m`
                        : `${ep.runtime}m`
                      : '';
                    return (
                      <div
                        key={ep.id}
                        role="button"
                        tabIndex={isAvailable ? 0 : -1}
                        aria-disabled={!isAvailable}
                        onClick={() => {
                          if (isAvailable) openPlayer({ season: ep.seasonNumber, episode: ep.episodeNumber });
                        }}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && isAvailable) {
                            e.preventDefault();
                            openPlayer({ season: ep.seasonNumber, episode: ep.episodeNumber });
                          }
                        }}
                        className={`group flex w-full items-center gap-5 px-4 py-5 text-left transition first:rounded-t-xl last:rounded-b-xl ${
                          !isAvailable ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                        } ${
                          isActiveEp
                            ? isLight
                              ? 'bg-zinc-200/80'
                              : 'bg-[#2a2a2c]'
                            : isLight
                              ? 'hover:bg-zinc-100'
                              : 'hover:bg-[#1e1e22]'
                        }`}
                      >
                        <span
                          className={`w-8 shrink-0 text-center text-2xl font-light ${
                            isLight ? 'text-zinc-500' : 'text-zinc-400'
                          }`}
                        >
                          {ep.episodeNumber || idx + 1}
                        </span>

                        <div className="relative aspect-video w-36 shrink-0 overflow-hidden rounded-md bg-zinc-900 sm:w-44">
                          {thumb ? (
                            <img src={thumb} alt={ep.name} className="h-full w-full object-cover" />
                          ) : null}
                          <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100">
                            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white bg-black/55">
                              <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
                            </span>
                          </div>
                        </div>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center justify-between gap-4">
                            <p className="truncate text-sm font-bold sm:text-base">
                              {ep.name}
                            </p>
                            {durText ? (
                              <span className="shrink-0 text-xs font-medium text-zinc-400">
                                {durText}
                              </span>
                            ) : null}
                          </div>
                          <p
                            className={`line-clamp-3 text-xs leading-relaxed sm:text-[13px] ${
                              isLight ? 'text-zinc-600' : 'text-zinc-400'
                            }`}
                          >
                            {ep.overview}
                          </p>
                        </div>

                        {canUseOfflineDownload ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleDownload(ep.seasonNumber, ep.episodeNumber);
                            }}
                            title={
                              epPct !== null
                                ? `${isEn ? 'Downloading' : 'Mengunduh'} ${epPct}%`
                                : epDone
                                  ? isEn
                                    ? `Play S${ep.seasonNumber}:E${ep.episodeNumber} offline`
                                    : `Putar S${ep.seasonNumber}:E${ep.episodeNumber} offline`
                                  : isEn
                                    ? `Download S${ep.seasonNumber}:E${ep.episodeNumber}`
                                    : `Unduh S${ep.seasonNumber}:E${ep.episodeNumber}`
                            }
                            aria-label={`Download S${ep.seasonNumber}:E${ep.episodeNumber}`}
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition cursor-pointer ${
                              isLight ? 'hover:bg-zinc-200 text-zinc-900' : 'hover:bg-white/10 text-white'
                            }`}
                          >
                            {epPct !== null ? (
                              <PieProgressIcon percent={epPct} className="h-6 w-6" />
                            ) : epDone ? (
                              <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                            ) : (
                              <Download className="h-6 w-6" />
                            )}
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : activeTab === 'trailers' ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {trailerList.map((vid) => {
                const isCurrent = vid.key === trailerKey;
                return (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => {
                      setSelectedTrailerKey(vid.key);
                      setTrailerPausedByScroll(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                      isCurrent
                        ? 'border-[#E50914] bg-[#E50914]/10'
                        : isLight
                          ? 'border-zinc-200 bg-white hover:border-zinc-400'
                          : 'border-white/10 bg-[#121218] hover:border-white/25'
                    }`}
                  >
                    <div className="relative aspect-video w-full bg-zinc-900">
                      <img
                        src={`https://img.youtube.com/vi/${vid.key}/hqdefault.jpg`}
                        alt={vid.name}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                        {isCurrent ? (
                          <Volume2 className="h-7 w-7 text-white" />
                        ) : (
                          <Play className="h-7 w-7 fill-white text-white" />
                        )}
                      </div>
                    </div>
                    <div className="p-3">
                      <p className={`line-clamp-1 text-sm font-bold ${isCurrent ? 'text-[#E50914]' : ''}`}>
                        {vid.name}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-zinc-400">
                        <span>{vid.type}</span>
                        {vid.official ? (
                          <span className="rounded border border-zinc-500 px-1.5 py-0.5 text-[10px]">
                            Official
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {similarItems.map((item) => {
                const img = getTmdbImageUrl(item.posterPath || item.backdropPath, 'w342');
                return (
                  <button
                    key={`${item.mediaType}-${item.id}`}
                    type="button"
                    onClick={() => navigate(`/detail/${item.mediaType}/${item.id}`)}
                    className="overflow-hidden rounded-lg bg-zinc-900 transition hover:scale-105 cursor-pointer"
                  >
                    <div className="aspect-[2/3] w-full">
                      {img ? (
                        <img src={img} alt={item.title} className="h-full w-full object-cover" />
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Full-screen Netflix Credits & Details Modal */}
      {castModalOpen && creditsMeta ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#1b1b1e] text-white">
          <div className="flex items-center justify-between px-8 py-6">
            <div className="w-10" />
            <h2 className="truncate px-4 text-center text-xl font-extrabold tracking-tight sm:text-2xl">
              {detail.title}
            </h2>
            <button
              type="button"
              onClick={() => setCastModalOpen(false)}
              aria-label="Close"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-8 pb-20 pt-2">
            <div className="mx-auto flex max-w-lg flex-col items-center space-y-8 text-center">
              {creditsMeta.directors.length > 0 ? (
                <section className="space-y-2.5">
                  <h3 className="text-lg font-extrabold text-white">
                    {isEn ? 'Director' : 'Sutradara'}
                  </h3>
                  <div className="space-y-1.5">
                    {creditsMeta.directors.map((name) => (
                      <p key={name} className="text-base text-[#b3b3ba]">
                        {name}
                      </p>
                    ))}
                  </div>
                </section>
              ) : null}

              {creditsMeta.writers.length > 0 ? (
                <section className="space-y-2.5">
                  <h3 className="text-lg font-extrabold text-white">
                    {isEn ? 'Writers' : 'Penulis'}
                  </h3>
                  <div className="space-y-1.5">
                    {creditsMeta.writers.map((name) => (
                      <p key={name} className="text-base text-[#b3b3ba]">
                        {name}
                      </p>
                    ))}
                  </div>
                </section>
              ) : null}

              <section className="flex flex-col items-center space-y-2.5">
                <h3 className="text-lg font-extrabold text-white">
                  {isEn ? 'Age Rating' : 'Peringkat Usia'}
                </h3>
                <span className="rounded bg-[#3d3d42] px-3 py-1 text-base font-semibold text-white">
                  {creditsMeta.ageRating}
                </span>
                <p className="text-sm text-[#b3b3ba]">{creditsMeta.advisory}</p>
              </section>

              {(creditsMeta.originLabel || creditsMeta.genres.length > 0) ? (
                <section className="space-y-2.5">
                  <h3 className="text-lg font-extrabold text-white">
                    {isEn ? 'Genres' : 'Genre'}
                  </h3>
                  <div className="space-y-1.5">
                    {creditsMeta.originLabel ? (
                      <p className="text-base text-[#b3b3ba]">{creditsMeta.originLabel}</p>
                    ) : null}
                    {creditsMeta.genres.map((g) => (
                      <p key={g} className="text-base text-[#b3b3ba]">
                        {g}
                      </p>
                    ))}
                  </div>
                </section>
              ) : null}

              {creditsMeta.moodTags.length > 0 ? (
                <section className="space-y-2.5">
                  <h3 className="text-lg font-extrabold text-white">
                    {isEn ? 'This title is' : 'Judul ini adalah'}
                  </h3>
                  <div className="space-y-1.5">
                    {creditsMeta.moodTags.map((mood) => (
                      <p key={mood} className="text-base text-[#b3b3ba]">
                        {mood}
                      </p>
                    ))}
                  </div>
                </section>
              ) : null}

              {detail.cast.length > 0 ? (
                <section className="space-y-2.5 pt-2">
                  <h3 className="text-lg font-extrabold text-white">{t.detail.castTitle}</h3>
                  <div className="space-y-1.5">
                    {detail.cast.map((actor) => (
                      <p key={actor.id} className="text-base text-[#b3b3ba]">
                        {actor.name}
                        {actor.character ? (
                          <span className="ml-2 text-xs text-zinc-500">({actor.character})</span>
                        ) : null}
                      </p>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
