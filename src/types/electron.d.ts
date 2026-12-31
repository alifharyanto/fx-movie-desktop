export interface DesktopDeviceInfo {
  platform: string;
  arch: string;
  osVersion: string;
  hostname: string;
  totalMemoryGb: number;
  cpuModel: string;
  electronVersion: string;
  chromeVersion: string;
}

export interface OfflineDownloadProgress {
  mediaKey: string;
  status: 'downloading' | 'completed' | 'cancelled' | 'error';
  completed?: number;
  total?: number;
  percent?: number;
  bytes?: number;
  error?: string;
}

export interface OfflineDownloadRecord {
  mediaKey: string;
  id: string | number;
  mediaType: 'movie' | 'tv';
  season: number | null;
  episode: number | null;
  title: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  streamType: 'dash' | 'hls';
  quality: { id: string; height: number; bitrate: number; codecs?: string };
  audioTrack: { id: string; lang: string; label: string } | null;
  durationSec: number;
  videoSegments: number;
  audioSegments: number;
  subtitles: Array<{ language: string; languageCode: string; file: string }>;
  sizeBytes: number;
  downloadedAt: number;
  status: 'completed';
}

export interface FxDesktopBridge {
  isElectron: boolean;
  openExternal: (url: string) => Promise<boolean>;
  setFullScreen: (enabled: boolean) => Promise<boolean>;
  getFullScreen: () => Promise<boolean>;
  getDeviceInfo: () => Promise<DesktopDeviceInfo>;
  clearCache: () => Promise<boolean>;
  offlineList: () => Promise<OfflineDownloadRecord[]>;
  offlineStart: (payload: {
    streamBaseUrl: string;
    plan: unknown;
    meta: {
      id: string | number;
      mediaType: 'movie' | 'tv';
      season?: number | null;
      episode?: number | null;
      title: string;
      posterUrl?: string | null;
      backdropUrl?: string | null;
    };
  }) => Promise<OfflineDownloadRecord | null>;
  offlineCancel: (mediaKey: string) => Promise<boolean>;
  offlineRemove: (mediaKey: string) => Promise<boolean>;
  offlineGetPlaybackUrl: (mediaKey: string) => Promise<{
    url: string;
    streamType: 'dash' | 'hls';
    subtitles: Array<{ language: string; languageCode: string; url: string }>;
    meta: OfflineDownloadRecord;
  } | null>;
  onOfflineProgress: (callback: (data: OfflineDownloadProgress) => void) => () => void;
  onFullScreenChanged: (callback: (isFs: boolean) => void) => () => void;
}

declare global {
  interface Window {
    fxDesktop?: FxDesktopBridge;
  }
  namespace JSX {
    interface IntrinsicElements {
      webview: React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          src?: string;
          partition?: string;
          allowpopups?: boolean | string;
        },
        HTMLElement
      >;
    }
  }
}

export {};
