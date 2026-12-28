export type ApiTargetMode = 'auto' | 'local' | 'production';
export type ResolvedApiTarget = 'local' | 'production';

const API_PREFIX = '/api/v1';
const DEFAULT_HTTP_TIMEOUT_MS = 15_000;

export const API_ENDPOINTS: Record<ResolvedApiTarget, string> = {
  local: 'http://localhost:3000',
  production: 'https://fxdev-fxintelligence.vercel.app',
};

function parseTargetMode(raw: string | undefined): ApiTargetMode {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === 'local' || v === 'production' || v === 'auto') return v;
  return 'auto';
}

function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (trimmed.toLowerCase().endsWith(API_PREFIX)) {
    return trimmed.slice(0, -API_PREFIX.length);
  }
  return trimmed;
}

export function getApiBaseUrl(): string {
  const mode = parseTargetMode(import.meta.env.VITE_API_TARGET);
  const envLocal = normalizeBaseUrl(import.meta.env.VITE_API_URL_LOCAL ?? '');
  const envProd = normalizeBaseUrl(import.meta.env.VITE_API_URL_PROD ?? '');

  const target: ResolvedApiTarget =
    mode === 'local' || mode === 'production'
      ? mode
      : import.meta.env.DEV
        ? 'local'
        : 'production';

  if (target === 'production') {
    return envProd || API_ENDPOINTS.production;
  }
  return envLocal || API_ENDPOINTS.local;
}

export function buildApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getApiBaseUrl()}${API_PREFIX}${normalizedPath}`;
}

export async function httpFetch(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<Response> {
  const { timeoutMs = DEFAULT_HTTP_TIMEOUT_MS, signal, ...restInit } = init;
  const controller = new AbortController();
  const onAbort = () => controller.abort();

  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }

  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(buildApiUrl(path), {
      ...restInit,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

export function openExternalUrl(url: string): void {
  const trimmed = url.trim();
  if (!trimmed) return;
  if (window.fxDesktop?.openExternal) {
    void window.fxDesktop.openExternal(trimmed);
  } else {
    window.open(trimmed, '_blank', 'noopener,noreferrer');
  }
}
