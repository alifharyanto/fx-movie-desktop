import { getApiBaseUrl, httpFetch } from '@/lib/http';

const ACCESS_TOKEN_KEY = 'fx_movie_desktop_access_token';
const REFRESH_TOKEN_KEY = 'fx_movie_desktop_refresh_token';

let refreshInFlight: Promise<string | null> | null = null;
let onAuthExpiredCallback: (() => void) | null = null;
let onAccountBannedCallback:
  | ((
      reason: string | null,
      meta?: { status?: string | null; durationText?: string | null; expiresAt?: string | null },
    ) => void)
  | null = null;

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string[]>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function setAuthExpiredHandler(cb: (() => void) | null): void {
  onAuthExpiredCallback = cb;
}

export function setAccountBannedHandler(
  cb:
    | ((
        reason: string | null,
        meta?: { status?: string | null; durationText?: string | null; expiresAt?: string | null },
      ) => void)
    | null,
): void {
  onAccountBannedCallback = cb;
}

export function saveAuthTokens(accessToken: string, refreshToken: string): void {
  try {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  } catch {
    // Abaikan jika storage penuh
  }
}

export function clearAuthTokens(): void {
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // Abaikan
  }
}

export function getStoredAccessToken(): string | null {
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredRefreshToken(): string | null {
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function buildHeaders(accessToken: string | null, hasBody: boolean): Record<string, string> {
  const headers: Record<string, string> = {};
  if (hasBody) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return headers;
}

interface ApiRawResponse<T> {
  success: boolean;
  data?: T;
  meta?: Record<string, unknown>;
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, string[]>;
  };
}

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const currentRefresh = getStoredRefreshToken();
      if (!currentRefresh) {
        clearAuthTokens();
        onAuthExpiredCallback?.();
        return null;
      }

      const res = await httpFetch('/auth/refresh', {
        method: 'POST',
        headers: buildHeaders(null, true),
        body: JSON.stringify({ refreshToken: currentRefresh }),
      });

      const json = (await res.json()) as ApiRawResponse<{
        accessToken: string;
        refreshToken: string;
      }>;

      if (res.status === 403 && json.error?.code === 'ACCOUNT_BANNED') {
        const reason = json.error?.details?.reason?.[0] ?? null;
        onAccountBannedCallback?.(reason);
        return null;
      }

      if (!res.ok || !json.success || !json.data) {
        if (res.status === 401 || res.status === 403) {
          clearAuthTokens();
          onAuthExpiredCallback?.();
        }
        return null;
      }

      saveAuthTokens(json.data.accessToken, json.data.refreshToken);
      return json.data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function requestJson<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  options?: { auth?: boolean; retryOn401?: boolean; timeoutMs?: number },
): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const useAuth = options?.auth !== false;
  const allowRetry = options?.retryOn401 !== false;
  const token = useAuth ? getStoredAccessToken() : null;
  const hasBody = body !== undefined;

  let res: Response;
  try {
    res = await httpFetch(path, {
      method,
      headers: buildHeaders(token, hasBody),
      body: hasBody ? JSON.stringify(body) : undefined,
      timeoutMs: options?.timeoutMs,
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const hint = import.meta.env.DEV ? ` (${getApiBaseUrl()})` : '';
    throw new ApiError(
      0,
      isTimeout ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
      isTimeout
        ? `Koneksi ke server terlalu lama${hint}. Pastikan backend aktif.`
        : `Tidak dapat terhubung ke server${hint}. Periksa koneksi internet.`,
    );
  }

  if (res.status === 401 && useAuth && allowRetry) {
    const newAccessToken = await refreshAccessTokenSingleFlight();
    if (newAccessToken) {
      return requestJson<T>(method, path, body, {
        auth: true,
        retryOn401: false,
      });
    }
  }

  let parsed: ApiRawResponse<T> | null = null;
  try {
    parsed = (await res.json()) as ApiRawResponse<T>;
  } catch {
    throw new ApiError(
      res.status,
      'INVALID_RESPONSE',
      'Server mengembalikan respons yang tidak dapat dibaca.',
    );
  }

  if (!res.ok || !parsed.success) {
    if (res.status === 403 && parsed.error?.code === 'ACCOUNT_BANNED') {
      const reason = parsed.error?.details?.reason?.[0] ?? null;
      const status = parsed.error?.details?.status?.[0] ?? null;
      const durationText = parsed.error?.details?.duration?.[0] ?? null;
      const expiresAt = parsed.error?.details?.expiresAt?.[0] ?? null;
      onAccountBannedCallback?.(reason, { status, durationText, expiresAt });
    }
    throw new ApiError(
      res.status,
      parsed.error?.code ?? 'REQUEST_FAILED',
      parsed.error?.message ?? 'Permintaan gagal diproses.',
      parsed.error?.details,
    );
  }

  return { data: parsed.data as T, meta: parsed.meta };
}

export const apiGet = <T,>(path: string, options?: { auth?: boolean; timeoutMs?: number }) =>
  requestJson<T>('GET', path, undefined, options);

export const apiPost = <T,>(
  path: string,
  body?: unknown,
  options?: { auth?: boolean; timeoutMs?: number },
) => requestJson<T>('POST', path, body, options);

export const apiPatch = <T,>(
  path: string,
  body?: unknown,
  options?: { auth?: boolean; timeoutMs?: number },
) => requestJson<T>('PATCH', path, body, options);

export const apiPut = <T,>(path: string, body?: unknown, options?: { auth?: boolean }) =>
  requestJson<T>('PUT', path, body, options);

export const apiDelete = <T,>(path: string, body?: unknown, options?: { auth?: boolean }) =>
  requestJson<T>('DELETE', path, body, options);
