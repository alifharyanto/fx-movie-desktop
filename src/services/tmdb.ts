import { apiGet } from '@/services/api';
import { useSettingsStore } from '@/store/settingsStore';
import type { EditorialShelf, EpisodeItem, MediaDetail, MediaItem } from '@/types';

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

export type TmdbImageSize = 'w185' | 'w342' | 'w500' | 'w780' | 'w1280' | 'original';

export function getTmdbImageUrl(
  path: string | null | undefined,
  size: TmdbImageSize = 'w500',
): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${TMDB_IMAGE_BASE}/${size}${normalized}`;
}

export interface HomeCatalogData {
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
  shelves?: EditorialShelf[];
}

function getLangQuery(): string {
  return useSettingsStore.getState().language === 'en' ? 'en-US' : 'id-ID';
}

export async function fetchTmdbHomeCatalog(): Promise<HomeCatalogData> {
  const { data } = await apiGet<HomeCatalogData>(`/movies/catalog?lang=${getLangQuery()}`);
  return data;
}

export async function fetchTmdbRecommended(): Promise<MediaItem[]> {
  const { data } = await apiGet<{ items: MediaItem[] }>(
    `/movies/recommended?lang=${getLangQuery()}`,
  );
  return data.items ?? [];
}

export async function searchTmdbMulti(query: string): Promise<MediaItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const { data } = await apiGet<{ items: MediaItem[] }>(
    `/movies/search?q=${encodeURIComponent(trimmed)}&lang=${getLangQuery()}`,
  );
  return data.items ?? [];
}

export async function fetchTmdbDetail(
  mediaType: 'movie' | 'tv',
  id: number,
): Promise<MediaDetail> {
  const { data } = await apiGet<{ detail: MediaDetail }>(
    `/movies/${mediaType}/${id}?lang=${getLangQuery()}`,
  );
  return data.detail;
}

export async function fetchTmdbSeasonEpisodes(
  tvId: number,
  seasonNumber: number,
): Promise<EpisodeItem[]> {
  const { data } = await apiGet<{ episodes: EpisodeItem[] }>(
    `/movies/tv/${tvId}/season/${seasonNumber}?lang=${getLangQuery()}`,
  );
  return data.episodes ?? [];
}

export function formatRuntimeMinutes(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return '';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}j`;
  return `${hrs}j ${mins}m`;
}
