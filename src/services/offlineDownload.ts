import { apiGet } from '@/services/api';
import type { OfflineDownloadProgress, OfflineDownloadRecord } from '@/types/electron';

export interface DownloadQualityOption {
  id: string;
  height: number;
  bitrate: number;
  codecs?: string;
}

export interface DownloadPlanResponse {
  allowed: boolean;
  streamBaseUrl: string;
  platform: 'desktop';
  mediaKey: string;
  storageFormat: 'fx-offline-segments';
  streamType: 'dash' | 'hls';
  drmProtected: boolean;
  durationSec: number;
  selectedQuality: DownloadQualityOption;
  availableQualities: DownloadQualityOption[];
  audioTrack: { id: string; lang: string; label: string } | null;
  video: { initUrl: string | null; segments: string[]; totalSegments: number };
  audio: { initUrl: string | null; segments: string[]; totalSegments: number } | null;
  subtitles: Array<{
    id: string;
    language: string;
    languageCode: string;
    type: string;
    proxyUrl: string;
  }>;
  error?: string;
  code?: string;
}

export function isOfflineDownloadSupportedDesktop(): boolean {
  // Khusus aplikasi desktop Electron (.exe). Versi desktop-web otomatis ditolak.
  return Boolean(window.fxDesktop?.isElectron);
}

/**
 * Meminta rencana unduhan offline MELALUI backend-fx-developer (platform=desktop).
 * Ditolak otomatis bila berjalan di web browser (desktop-web).
 */
export async function requestDesktopDownloadPlan(params: {
  id: number | string;
  mediaType: 'movie' | 'tv';
  season?: number;
  episode?: number;
  quality?: '480p' | '720p' | '1080p';
  lang?: 'id' | 'en';
}): Promise<DownloadPlanResponse> {
  if (!isOfflineDownloadSupportedDesktop()) {
    throw new Error('Fitur unduhan offline hanya tersedia di aplikasi FX Movie Desktop (.exe), bukan versi web.');
  }

  const qs = new URLSearchParams({
    platform: 'desktop',
    quality: params.quality ?? '720p',
    lang: params.lang ?? 'id',
  });
  if (params.mediaType === 'tv') {
    qs.set('season', String(params.season ?? 1));
    qs.set('episode', String(params.episode ?? 1));
  }

  const { data } = await apiGet<DownloadPlanResponse>(
    `/movies/download-plan/${params.mediaType}/${encodeURIComponent(String(params.id))}?${qs.toString()}`,
    { auth: true, timeoutMs: 25000 },
  );
  if (!data?.allowed) {
    throw new Error(data?.error || 'Gagal meminta data unduhan offline.');
  }
  return data;
}

export async function startDesktopOfflineDownload(params: {
  id: number | string;
  mediaType: 'movie' | 'tv';
  season?: number;
  episode?: number;
  title: string;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  quality?: '480p' | '720p' | '1080p';
  lang?: 'id' | 'en';
}): Promise<OfflineDownloadRecord | null> {
  const plan = await requestDesktopDownloadPlan(params);
  return window.fxDesktop!.offlineStart({
    streamBaseUrl: plan.streamBaseUrl,
    plan,
    meta: {
      id: params.id,
      mediaType: params.mediaType,
      season: params.season ?? null,
      episode: params.episode ?? null,
      title: params.title,
      posterUrl: params.posterUrl ?? null,
      backdropUrl: params.backdropUrl ?? null,
    },
  });
}

export async function listDesktopOfflineDownloads(): Promise<OfflineDownloadRecord[]> {
  if (!window.fxDesktop?.offlineList) return [];
  return window.fxDesktop.offlineList();
}

export async function cancelDesktopOfflineDownload(mediaKey: string): Promise<boolean> {
  if (!window.fxDesktop?.offlineCancel) return false;
  return window.fxDesktop.offlineCancel(mediaKey);
}

export async function removeDesktopOfflineDownload(mediaKey: string): Promise<boolean> {
  if (!window.fxDesktop?.offlineRemove) return false;
  return window.fxDesktop.offlineRemove(mediaKey);
}

export function subscribeDesktopOfflineProgress(
  callback: (data: OfflineDownloadProgress) => void,
): () => void {
  if (!window.fxDesktop?.onOfflineProgress) return () => {};
  return window.fxDesktop.onOfflineProgress(callback);
}

export async function getDesktopOfflinePlaybackUrl(mediaKey: string) {
  if (!window.fxDesktop?.offlineGetPlaybackUrl) return null;
  return window.fxDesktop.offlineGetPlaybackUrl(mediaKey);
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${Math.round(mb)} MB`;
}
