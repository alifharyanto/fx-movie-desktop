import { create } from 'zustand';
import { apiDelete, apiGet, apiPut } from '@/services/api';
import {
  fetchTmdbHomeCatalog,
  fetchTmdbRecommended,
  searchTmdbMulti,
} from '@/services/tmdb';
import { VIDLINK_STORAGE_KEY } from '@/services/vidlink';
import type {
  EditorialShelf,
  MediaItem,
  VidlinkPlayerEventData,
  VidlinkProgressEntry,
  VidlinkProgressMap,
} from '@/types';

const WATCHLIST_KEY = '@fxmovie-desktop/watchlist';
const LIKES_KEY = '@fxmovie-desktop/likes';
const RATINGS_KEY = '@fxmovie-desktop/ratings';
const UNAVAILABLE_KEY = '@fxmovie-desktop/unavailable';

export type MediaRating = 'dislike' | 'like' | 'love';

function getProgressKey(mediaType: string, id: number): string {
  return `${mediaType}:${id}`;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Abaikan
  }
}

let progressSyncTimer: ReturnType<typeof setTimeout> | null = null;
const pendingProgressKeys = new Set<string>();

export function flushProgressSyncNow(getMap: () => VidlinkProgressMap): void {
  if (progressSyncTimer) {
    clearTimeout(progressSyncTimer);
    progressSyncTimer = null;
  }
  const batch: VidlinkProgressMap = {};
  const current = getMap();
  for (const key of pendingProgressKeys) {
    if (current[key]) batch[key] = current[key];
  }
  pendingProgressKeys.clear();
  if (Object.keys(batch).length > 0) {
    void apiPut('/movies/me/progress', { progressMap: batch }).catch(() => {});
  }
}

function queueProgressSync(mediaId: string, _getMap: () => VidlinkProgressMap): void {
  // Strategi stabil sesuai alur user:
  // Saat menonton cukup simpan ke localStorage dulu (tanpa spam DB).
  // Pengiriman ke database dijalankan saat user keluar dari media player (flushProgressNow).
  pendingProgressKeys.add(mediaId);
}

function mergeProgressEntry(
  existing: VidlinkProgressEntry | undefined,
  incoming: VidlinkProgressEntry,
): VidlinkProgressEntry {
  if (!existing) return incoming;
  const existingWatched = existing.progress?.watched ?? 0;
  const incomingWatched = incoming.progress?.watched ?? 0;
  const keepExistingMain = incomingWatched < 3 && existingWatched > 10;

  const mergedShowProgress: NonNullable<VidlinkProgressEntry['show_progress']> = {
    ...(existing.show_progress ?? {}),
  };

  if (incoming.show_progress) {
    for (const [epKey, epVal] of Object.entries(incoming.show_progress)) {
      const oldEp = mergedShowProgress[epKey];
      if (oldEp && (epVal?.progress?.watched ?? 0) < 3 && (oldEp?.progress?.watched ?? 0) > 10) {
        continue;
      }
      mergedShowProgress[epKey] = epVal;
    }
  }

  return {
    ...existing,
    ...incoming,
    progress: keepExistingMain ? existing.progress : incoming.progress,
    last_season_watched: keepExistingMain
      ? existing.last_season_watched ?? incoming.last_season_watched
      : incoming.last_season_watched ?? existing.last_season_watched,
    last_episode_watched: keepExistingMain
      ? existing.last_episode_watched ?? incoming.last_episode_watched
      : incoming.last_episode_watched ?? existing.last_episode_watched,
    show_progress: Object.keys(mergedShowProgress).length > 0 ? mergedShowProgress : undefined,
    last_updated: Math.max(existing.last_updated ?? 0, incoming.last_updated ?? Date.now()),
  };
}

interface MediaState {
  isLoadingCatalog: boolean;
  catalogError: string | null;

  featured: MediaItem | null;
  trending: MediaItem[];
  popularIndonesia: MediaItem[];
  popularMovies: MediaItem[];
  popularTv: MediaItem[];
  topSeries: MediaItem[];
  anime: MediaItem[];
  indonesian: MediaItem[];
  family: MediaItem[];
  genres: Record<string, MediaItem[]>;
  shelves: EditorialShelf[];
  recommendedList: MediaItem[];

  searchQuery: string;
  searchResults: MediaItem[];
  isSearching: boolean;

  watchlist: MediaItem[];
  likedKeys: string[];
  ratingsMap: Record<string, MediaRating>;
  unavailableKeys: string[];
  progressMap: VidlinkProgressMap;

  loadCatalog: () => Promise<void>;
  syncFromServer: () => Promise<void>;
  resetUserData: () => void;
  loadRecommended: () => Promise<void>;
  searchMedia: (query: string) => Promise<void>;
  clearSearch: () => void;

  toggleWatchlist: (item: MediaItem) => void;
  removeFromWatchlist: (mediaType: string, id: number) => void;
  toggleLike: (mediaType: string, id: number) => void;
  setMediaRating: (mediaType: string, id: number, rating: MediaRating | null) => void;
  markUnavailable: (mediaType: string, id: number) => void;

  mergeVidlinkProgress: (incoming: VidlinkProgressMap) => void;
  flushProgressNow: () => void;
  removeProgressItem: (id: number | string) => void;
  recordPlayerEvent: (
    event: VidlinkPlayerEventData,
    meta?: {
      id: number;
      mediaType: 'movie' | 'tv' | 'anime';
      title: string;
      posterPath?: string | null;
      backdropPath?: string | null;
      season?: number;
      episode?: number;
      expectedDurationSec?: number;
    },
  ) => void;
}

export const useMediaStore = create<MediaState>((set, get) => ({
  isLoadingCatalog: false,
  catalogError: null,

  featured: null,
  trending: [],
  popularIndonesia: [],
  popularMovies: [],
  popularTv: [],
  topSeries: [],
  anime: [],
  indonesian: [],
  family: [],
  genres: {},
  shelves: [],
  recommendedList: [],

  searchQuery: '',
  searchResults: [],
  isSearching: false,

  watchlist: readJson<MediaItem[]>(WATCHLIST_KEY, []),
  likedKeys: readJson<string[]>(LIKES_KEY, []),
  ratingsMap: readJson<Record<string, MediaRating>>(RATINGS_KEY, {}),
  unavailableKeys: readJson<string[]>(UNAVAILABLE_KEY, []),
  progressMap: readJson<VidlinkProgressMap>(VIDLINK_STORAGE_KEY, {}),

  loadCatalog: async () => {
    set({ isLoadingCatalog: true, catalogError: null });
    try {
      const c = await fetchTmdbHomeCatalog();
      set({
        featured: c.featured,
        trending: c.trending,
        popularIndonesia: c.popularIndonesia,
        popularMovies: c.popularMovies,
        popularTv: c.popularTv,
        topSeries: c.topSeries,
        anime: c.anime,
        indonesian: c.indonesian,
        family: c.family,
        genres: c.genres ?? {},
        shelves: Array.isArray(c.shelves) ? c.shelves : [],
      });
    } catch (err) {
      set({
        catalogError:
          err instanceof Error ? err.message : 'Gagal memuat katalog dari server.',
      });
    } finally {
      set({ isLoadingCatalog: false });
    }
  },

  loadRecommended: async () => {
    try {
      const items = await fetchTmdbRecommended();
      if (items.length > 0) set({ recommendedList: items });
    } catch {
      const s = get();
      set({ recommendedList: [...s.trending, ...s.popularMovies, ...s.popularTv].slice(0, 50) });
    }
  },

  searchMedia: async (query) => {
    const trimmed = query.trim();
    set({ searchQuery: query });
    if (!trimmed) {
      set({ searchResults: [], isSearching: false });
      return;
    }
    set({ isSearching: true });
    try {
      const items = await searchTmdbMulti(trimmed);
      set({ searchResults: items });
    } catch {
      set({ searchResults: [] });
    } finally {
      set({ isSearching: false });
    }
  },

  clearSearch: () => set({ searchQuery: '', searchResults: [] }),

  syncFromServer: async () => {
    try {
      const { data } = await apiGet<{
        watchlist: MediaItem[];
        ratingsMap: Record<string, MediaRating>;
        likedKeys: string[];
        progressMap: VidlinkProgressMap;
      }>('/movies/me/sync');

      const localProgress = get().progressMap;
      const mergedProgress: VidlinkProgressMap = { ...localProgress };
      for (const [k, entry] of Object.entries(data.progressMap ?? {})) {
        if (!entry || typeof entry !== 'object') continue;
        mergedProgress[k] = mergeProgressEntry(localProgress[k], entry);
      }

      const seenWl = new Set<string>();
      const mergedWatchlist: MediaItem[] = [];
      for (const item of [...(data.watchlist ?? []), ...get().watchlist]) {
        const k = `${item.mediaType}:${item.id}`;
        if (!seenWl.has(k)) {
          seenWl.add(k);
          mergedWatchlist.push(item);
        }
      }

      const mergedRatings: Record<string, MediaRating> = {
        ...get().ratingsMap,
        ...(data.ratingsMap ?? {}),
      };
      const mergedLiked = Array.from(
        new Set([...(data.likedKeys ?? []), ...get().likedKeys]),
      );

      set({
        watchlist: mergedWatchlist,
        ratingsMap: mergedRatings,
        likedKeys: mergedLiked,
        progressMap: mergedProgress,
      });

      writeJson(WATCHLIST_KEY, mergedWatchlist);
      writeJson(RATINGS_KEY, mergedRatings);
      writeJson(LIKES_KEY, mergedLiked);
      writeJson(VIDLINK_STORAGE_KEY, mergedProgress);
    } catch {
      // Tetap gunakan cache lokal
    }
  },

  resetUserData: () => {
    if (progressSyncTimer) clearTimeout(progressSyncTimer);
    pendingProgressKeys.clear();
    set({ watchlist: [], likedKeys: [], ratingsMap: {}, progressMap: {} });
    try {
      window.localStorage.removeItem(WATCHLIST_KEY);
      window.localStorage.removeItem(LIKES_KEY);
      window.localStorage.removeItem(RATINGS_KEY);
      window.localStorage.removeItem(VIDLINK_STORAGE_KEY);
    } catch {
      // Abaikan
    }
  },

  toggleWatchlist: (item) => {
    const current = get().watchlist;
    const exists = current.some((x) => x.id === item.id && x.mediaType === item.mediaType);
    const next = exists
      ? current.filter((x) => !(x.id === item.id && x.mediaType === item.mediaType))
      : [item, ...current];
    set({ watchlist: next });
    writeJson(WATCHLIST_KEY, next);
    if (exists) {
      void apiDelete(`/movies/me/watchlist/${item.mediaType}/${item.id}`).catch(() => {});
    } else {
      void apiPut('/movies/me/watchlist', {
        mediaType: item.mediaType,
        id: item.id,
        item,
      }).catch(() => {});
    }
  },

  removeFromWatchlist: (mediaType, id) => {
    const next = get().watchlist.filter((x) => !(x.id === id && x.mediaType === mediaType));
    set({ watchlist: next });
    writeJson(WATCHLIST_KEY, next);
    void apiDelete(`/movies/me/watchlist/${mediaType}/${id}`).catch(() => {});
  },

  toggleLike: (mediaType, id) => {
    const key = getProgressKey(mediaType, id);
    const current = get().likedKeys;
    const exists = current.includes(key);
    const next = exists ? current.filter((k) => k !== key) : [...current, key];
    const nextRatings = { ...get().ratingsMap };
    if (exists) delete nextRatings[key];
    else nextRatings[key] = 'like';
    set({ likedKeys: next, ratingsMap: nextRatings });
    writeJson(LIKES_KEY, next);
    writeJson(RATINGS_KEY, nextRatings);
    void apiPut('/movies/me/ratings', {
      mediaType,
      id,
      rating: exists ? null : 'like',
    }).catch(() => {});
  },

  setMediaRating: (mediaType, id, rating) => {
    const key = getProgressKey(mediaType, id);
    const nextRatings = { ...get().ratingsMap };
    if (rating === null) delete nextRatings[key];
    else nextRatings[key] = rating;
    const likedSet = new Set(get().likedKeys);
    if (rating === 'like' || rating === 'love') likedSet.add(key);
    else likedSet.delete(key);
    const nextLiked = Array.from(likedSet);
    set({ ratingsMap: nextRatings, likedKeys: nextLiked });
    writeJson(RATINGS_KEY, nextRatings);
    writeJson(LIKES_KEY, nextLiked);
    void apiPut('/movies/me/ratings', { mediaType, id, rating }).catch(() => {});
  },

  markUnavailable: (mediaType, id) => {
    const key = getProgressKey(mediaType, id);
    const current = get().unavailableKeys;
    if (current.includes(key)) return;
    const next = [...current, key];
    set({ unavailableKeys: next });
    writeJson(UNAVAILABLE_KEY, next);
  },

  removeProgressItem: (id) => {
    const next = { ...get().progressMap };
    delete next[String(id)];
    set({ progressMap: next });
    writeJson(VIDLINK_STORAGE_KEY, next);
    void apiDelete(`/movies/me/progress/${encodeURIComponent(String(id))}`).catch(() => {});
  },

  mergeVidlinkProgress: (incoming) => {
    const current = get().progressMap;
    const merged: VidlinkProgressMap = { ...current };
    for (const [k, entry] of Object.entries(incoming)) {
      if (!entry || typeof entry !== 'object') continue;
      merged[k] = mergeProgressEntry(current[k], entry);
      queueProgressSync(k, () => get().progressMap);
    }
    set({ progressMap: merged });
    writeJson(VIDLINK_STORAGE_KEY, merged);
  },

  flushProgressNow: () => {
    flushProgressSyncNow(() => get().progressMap);
  },

  recordPlayerEvent: (event, meta) => {
    if (!meta) return;
    const idKey = String(meta.id);
    const existing = get().progressMap[idKey];
    const seasonStr = String(meta.season ?? event.season ?? 1);
    const episodeStr = String(meta.episode ?? event.episode ?? 1);
    const epKey = `s${seasonStr}e${episodeStr}`;

    const existingWatched =
      meta.mediaType !== 'movie'
        ? (existing?.show_progress?.[epKey]?.progress?.watched ??
          (existing?.last_season_watched === seasonStr &&
          existing?.last_episode_watched === episodeStr
            ? existing?.progress?.watched ?? 0
            : 0))
        : (existing?.progress?.watched ?? 0);

    if (event.currentTime < 3 && existingWatched > 10) return;

    // Cegah bug durasi salah / 0 dari Vidlink (pakai runtime asli TMDB sebagai pengaman)
    const prevDuration =
      meta.mediaType !== 'movie'
        ? existing?.show_progress?.[epKey]?.progress?.duration ?? existing?.progress?.duration ?? 0
        : existing?.progress?.duration ?? 0;

    let safeDuration = event.duration > 0 ? event.duration : prevDuration || meta.expectedDurationSec || 0;
    if (
      meta.expectedDurationSec &&
      meta.expectedDurationSec > 300 &&
      safeDuration < meta.expectedDurationSec * 0.75
    ) {
      safeDuration = Math.max(safeDuration, meta.expectedDurationSec);
    } else if (prevDuration > 300 && safeDuration < prevDuration * 0.75) {
      safeDuration = prevDuration;
    }

    if (safeDuration <= 0 && event.currentTime < 5) return;

    const nextEntry: VidlinkProgressEntry = {
      id: meta.id,
      type: meta.mediaType,
      title: meta.title || existing?.title || 'Tayangan',
      poster_path: meta.posterPath ?? existing?.poster_path ?? null,
      backdrop_path: meta.backdropPath ?? existing?.backdrop_path ?? null,
      progress: { watched: event.currentTime, duration: safeDuration },
      ...(meta.mediaType !== 'movie'
        ? {
            last_season_watched: seasonStr,
            last_episode_watched: episodeStr,
            show_progress: {
              ...(existing?.show_progress ?? {}),
              [epKey]: {
                season: seasonStr,
                episode: episodeStr,
                progress: { watched: event.currentTime, duration: safeDuration },
              },
            },
          }
        : {}),
      last_updated: Date.now(),
    };

    const nextMap = { ...get().progressMap, [idKey]: nextEntry };
    set({ progressMap: nextMap });
    writeJson(VIDLINK_STORAGE_KEY, nextMap);
    queueProgressSync(idKey, () => get().progressMap);
  },
}));
