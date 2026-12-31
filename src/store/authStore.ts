import { create } from 'zustand';
import {
  ApiError,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  clearAuthTokens,
  getStoredAccessToken,
  getStoredRefreshToken,
  saveAuthTokens,
  setAccountBannedHandler,
  setAuthExpiredHandler,
} from '@/services/api';
import { useAppControlStore } from '@/store/appControlStore';
import { useMediaStore } from '@/store/mediaStore';
import type { UserProfile } from '@/types';

interface BackendUserPayload {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  hasPassword?: boolean;
  hasGoogleLinked?: boolean;
  timezone: string;
}

export interface OtpChallengeResponse {
  requiresOtp?: boolean;
  challengeId: string;
  emailMasked: string;
  expiresIn: number;
  deliveryChannel?: 'smtp' | 'resend' | 'console';
}

function mapUser(u: BackendUserPayload): UserProfile {
  return {
    id: u.id,
    name: u.fullName,
    email: u.email,
    avatarUrl: u.avatarUrl ?? null,
    hasPassword: u.hasPassword,
    hasGoogleLinked: u.hasGoogleLinked,
    timezone: u.timezone || 'Asia/Jakarta',
  };
}

const EMPTY_USER: UserProfile = {
  id: '',
  name: 'Pengguna',
  email: '',
  timezone: 'Asia/Jakarta',
};

const CACHED_USER_KEY = '@fxmovie-desktop/cached-user';

function saveCachedUser(user: UserProfile): void {
  try {
    window.localStorage.setItem(CACHED_USER_KEY, JSON.stringify(user));
  } catch {}
}

function loadCachedUser(): UserProfile | null {
  try {
    const raw = window.localStorage.getItem(CACHED_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    return parsed && typeof parsed.email === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

function clearCachedUser(): void {
  try {
    window.localStorage.removeItem(CACHED_USER_KEY);
  } catch {}
}

interface AuthState {
  isHydrated: boolean;
  isAuthenticated: boolean;
  user: UserProfile;

  hydrateAuth: () => Promise<void>;
  requestLoginOtp: (email: string, password: string) => Promise<OtpChallengeResponse>;
  verifyLoginOtp: (challengeId: string, code: string) => Promise<void>;
  requestRegisterOtp: (
    fullName: string,
    email: string,
    password: string,
  ) => Promise<OtpChallengeResponse>;
  verifyRegisterOtp: (challengeId: string, code: string) => Promise<void>;
  registerWithEmail: (fullName: string, email: string, password: string) => Promise<void>;
  requestEmailChangeOtp: (newEmail: string, currentPassword: string) => Promise<OtpChallengeResponse>;
  confirmEmailChangeOtp: (challengeId: string, code: string) => Promise<void>;
  requestPasswordChangeOtp: (currentPassword: string, newPassword: string) => Promise<OtpChallengeResponse>;
  requestForgotPasswordOtp: (newPassword: string) => Promise<OtpChallengeResponse>;
  confirmPasswordChangeOtp: (challengeId: string, code: string) => Promise<string>;
  deleteAccount: (payload: { password?: string; confirm?: string }) => Promise<void>;
  updateProfileName: (fullName: string) => Promise<void>;
  logoutSession: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  isHydrated: false,
  isAuthenticated: false,
  user: EMPTY_USER,

  hydrateAuth: async () => {
    setAuthExpiredHandler(() => {
      set({ isAuthenticated: false, user: EMPTY_USER });
    });
    setAccountBannedHandler((reason, meta) => {
      useAppControlStore.getState().setBanned(true, reason, meta);
    });

    try {
      const accessToken = getStoredAccessToken();
      const refreshToken = getStoredRefreshToken();
      if (accessToken || refreshToken) {
        const cachedUser = loadCachedUser();
        if (cachedUser) {
          set({ isAuthenticated: true, user: cachedUser });
        }
        const { data } = await apiGet<{ user: BackendUserPayload }>('/users/me');
        const freshUser = mapUser(data.user);
        saveCachedUser(freshUser);
        set({ isAuthenticated: true, user: freshUser });
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ACCOUNT_BANNED') {
        const reason = err.details?.reason?.[0] ?? null;
        useAppControlStore.getState().setBanned(true, reason);
        set({ isAuthenticated: false, user: EMPTY_USER });
      } else if (err instanceof ApiError && err.status === 401) {
        clearAuthTokens();
        clearCachedUser();
        set({ isAuthenticated: false, user: EMPTY_USER });
      } else {
        // Offline / timeout / 5xx: pertahankan sesi lokal!
        const cachedUser = loadCachedUser();
        set({ isAuthenticated: true, user: cachedUser ?? EMPTY_USER });
      }
    } finally {
      set({ isHydrated: true });
    }
  },

  requestLoginOtp: async (email, password) => {
    const { data } = await apiPost<OtpChallengeResponse>(
      '/auth/otp/login/request',
      { email, password },
      { auth: false },
    );
    return data;
  },

  verifyLoginOtp: async (challengeId, code) => {
    const { data } = await apiPost<{
      user: BackendUserPayload;
      accessToken: string;
      refreshToken: string;
    }>('/auth/otp/login/verify', { challengeId, code }, { auth: false });
    const user = mapUser(data.user);
    saveAuthTokens(data.accessToken, data.refreshToken);
    saveCachedUser(user);
    set({ isAuthenticated: true, user });
  },

  requestRegisterOtp: async (fullName, email, password) => {
    const { data } = await apiPost<OtpChallengeResponse>(
      '/auth/otp/register/request',
      { fullName, email, password },
      { auth: false },
    );
    return data;
  },

  verifyRegisterOtp: async (challengeId, code) => {
    const { data } = await apiPost<{
      user: BackendUserPayload;
      accessToken: string;
      refreshToken: string;
    }>('/auth/otp/register/verify', { challengeId, code }, { auth: false });
    const user = mapUser(data.user);
    saveAuthTokens(data.accessToken, data.refreshToken);
    saveCachedUser(user);
    set({ isAuthenticated: true, user });
  },

  registerWithEmail: async (fullName, email, password) => {
    const { data } = await apiPost<{
      user: BackendUserPayload;
      accessToken: string;
      refreshToken: string;
    }>('/auth/register', { fullName, email, password }, { auth: false });
    const user = mapUser(data.user);
    saveAuthTokens(data.accessToken, data.refreshToken);
    saveCachedUser(user);
    set({ isAuthenticated: true, user });
  },

  requestEmailChangeOtp: async (newEmail, currentPassword) => {
    const { data } = await apiPost<OtpChallengeResponse>('/users/me/email/request-otp', {
      newEmail,
      currentPassword,
    });
    return data;
  },

  confirmEmailChangeOtp: async (challengeId, code) => {
    const { data } = await apiPost<{ user: BackendUserPayload }>('/users/me/email/confirm-otp', {
      challengeId,
      code,
    });
    const user = mapUser(data.user);
    saveCachedUser(user);
    set({ user });
  },

  requestPasswordChangeOtp: async (currentPassword, newPassword) => {
    const { data } = await apiPost<OtpChallengeResponse>('/users/me/password/request-otp', {
      currentPassword,
      newPassword,
    });
    return data;
  },

  requestForgotPasswordOtp: async (newPassword) => {
    const { data } = await apiPost<OtpChallengeResponse>('/users/me/password/forgot-otp', {
      newPassword,
    });
    return data;
  },

  confirmPasswordChangeOtp: async (challengeId, code) => {
    const { data } = await apiPost<{ message: string }>('/users/me/password/confirm-otp', {
      challengeId,
      code,
    });
    return data.message;
  },

  deleteAccount: async (payload) => {
    await apiDelete('/users/me', payload);
    clearAuthTokens();
    clearCachedUser();
    set({ isAuthenticated: false, user: EMPTY_USER });
  },

  updateProfileName: async (fullName) => {
    const trimmed = fullName.trim();
    if (!trimmed) return;
    const { data } = await apiPatch<{ user: BackendUserPayload }>('/users/me', {
      fullName: trimmed,
    });
    const user = mapUser(data.user);
    saveCachedUser(user);
    set({ user });
  },

  logoutSession: async () => {
    try {
      const refreshToken = getStoredRefreshToken();
      if (refreshToken) {
        await apiPost('/auth/logout', { refreshToken }, { auth: false });
      }
    } catch {
      // Abaikan
    }
    clearAuthTokens();
    clearCachedUser();
    useAppControlStore.getState().clearBanState();
    useMediaStore.getState().resetUserData();
    set({ isAuthenticated: false, user: EMPTY_USER });
  },
}));
