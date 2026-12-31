import { create } from 'zustand';
import { APP_INFO } from '@/lib/information';
import { apiGet, getStoredAccessToken } from '@/services/api';

export type RemoteUpdateMode = 'none' | 'optional' | 'pause';

export interface RemoteAppConfig {
  appSlug: string;
  appName: string;
  tagline: string;
  latestVersion: string;
  minVersion: string;
  buildNumber: string;
  fileSize: string;
  downloadUrl: string;
  releaseNotes: string;
  updateMode: RemoteUpdateMode;
  updateTitle: string;
  updateMessage: string;
}

export function compareVersions(a: string, b: string): number {
  const pa = a.split(/[^0-9]+/).filter(Boolean).map((n) => Number(n) || 0);
  const pb = b.split(/[^0-9]+/).filter(Boolean).map((n) => Number(n) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x < y) return -1;
    if (x > y) return 1;
  }
  return 0;
}

interface AppControlState {
  isChecking: boolean;
  config: RemoteAppConfig | null;
  dismissedOptionalVersion: string | null;
  isBanned: boolean;
  bannedReason: string | null;
  accessStatus: string | null;
  accessDurationText: string | null;
  accessExpiresAt: string | null;
  versionBlocked: { blocked: boolean; version: string; message: string } | null;

  checkAppStatus: () => Promise<void>;
  dismissOptionalUpdate: () => void;
  setBanned: (
    isBanned: boolean,
    reason?: string | null,
    meta?: { status?: string | null; durationText?: string | null; expiresAt?: string | null },
  ) => void;
  clearBanState: () => void;
}

export const useAppControlStore = create<AppControlState>((set, get) => ({
  isChecking: false,
  config: null,
  dismissedOptionalVersion: null,
  isBanned: false,
  bannedReason: null,
  accessStatus: null,
  accessDurationText: null,
  accessExpiresAt: null,
  versionBlocked: null,

  checkAppStatus: async () => {
    if (get().isChecking) return;
    set({ isChecking: true });
    try {
      const token = getStoredAccessToken();
      const params = new URLSearchParams({
        version: APP_INFO.version,
        platform: 'windows',
        build: APP_INFO.buildNumber,
        device: typeof navigator !== 'undefined' ? navigator.platform || 'Windows PC' : 'Windows PC',
        os: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 60) : 'Windows',
      });
      const { data } = await apiGet<{
        app: RemoteAppConfig;
        accountStatus?: {
          isBanned: boolean;
          bannedReason: string | null;
          accessStatus?: string | null;
          durationText?: string | null;
          expiresAt?: string | null;
        } | null;
        versionBlocked?: {
          blocked: boolean;
          version: string;
          message: string;
        } | null;
      }>(`/apps/fx-movie-desktop?${params.toString()}`, { auth: Boolean(token) });

      const next: Partial<AppControlState> = {
        config: data.app,
        versionBlocked: data.versionBlocked?.blocked ? data.versionBlocked : null,
      };
      if (data.accountStatus) {
        next.isBanned = Boolean(data.accountStatus.isBanned);
        next.bannedReason = data.accountStatus.bannedReason ?? null;
        next.accessStatus = data.accountStatus.isBanned
          ? data.accountStatus.accessStatus ?? 'Dilarang akses'
          : null;
        next.accessDurationText = data.accountStatus.durationText ?? null;
        next.accessExpiresAt = data.accountStatus.expiresAt ?? null;
      }
      set(next);
    } catch {
      // Abaikan saat offline
    } finally {
      set({ isChecking: false });
    }
  },

  dismissOptionalUpdate: () => {
    set({ dismissedOptionalVersion: get().config?.latestVersion ?? APP_INFO.version });
  },
  setBanned: (isBanned, reason = null, meta) => {
    set({
      isBanned,
      bannedReason: reason ? reason.trim() : null,
      accessStatus: meta?.status ?? (isBanned ? 'Dilarang akses' : null),
      accessDurationText: meta?.durationText ?? null,
      accessExpiresAt: meta?.expiresAt ?? null,
    });
  },
  clearBanState: () =>
    set({
      isBanned: false,
      bannedReason: null,
      accessStatus: null,
      accessDurationText: null,
      accessExpiresAt: null,
    }),
}));

export function getUpdateUiState(
  config: RemoteAppConfig | null,
  dismissedOptionalVersion: string | null,
) {
  if (!config) return { isPauseBlocked: false, showOptionalModal: false };

  const newer =
    Boolean(config.latestVersion) && compareVersions(APP_INFO.version, config.latestVersion) < 0;
  const belowMin =
    Boolean(config.minVersion) && compareVersions(APP_INFO.version, config.minVersion) < 0;

  // Jangan tampilkan blokir atau popup update bila versi aplikasi sudah >= latestVersion
  if (!newer && !belowMin) {
    return { isPauseBlocked: false, showOptionalModal: false };
  }

  if (belowMin || (config.updateMode === 'pause' && newer)) {
    return { isPauseBlocked: true, showOptionalModal: false };
  }

  const showOptionalModal =
    (config.updateMode === 'optional' || newer) &&
    config.updateMode !== 'none' &&
    dismissedOptionalVersion !== config.latestVersion;

  return { isPauseBlocked: false, showOptionalModal };
}
