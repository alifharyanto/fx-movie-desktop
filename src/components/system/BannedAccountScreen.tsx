import { Loader2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { APP_INFO } from '@/lib/information';

function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  const parts: string[] = [];
  if (days > 0) parts.push(`${days} hari`);
  if (hours > 0 || days > 0) parts.push(`${pad(hours)} jam`);
  if (minutes > 0 || hours > 0 || days > 0) parts.push(`${pad(minutes)} menit`);
  parts.push(`${pad(seconds)} detik`);
  return `Selama ${parts.join(' ')}`;
}

export function BannedAccountScreen({
  email,
  reason,
  statusLabel,
  durationText,
  expiresAt,
  isChecking,
  onRetry,
  onLogout,
}: {
  email?: string;
  reason: string | null;
  statusLabel?: string | null;
  durationText?: string | null;
  expiresAt?: string | null;
  isChecking: boolean;
  onRetry: () => void;
  onLogout: () => void;
}) {
  const heading =
    statusLabel && statusLabel !== 'active' ? statusLabel : 'Akses akun dihentikan';

  const [remainingMs, setRemainingMs] = useState<number | null>(() => {
    if (!expiresAt) return null;
    const target = new Date(expiresAt).getTime();
    return Number.isFinite(target) ? Math.max(0, target - Date.now()) : null;
  });
  const autoRetriedRef = useRef(false);

  useEffect(() => {
    autoRetriedRef.current = false;
    if (!expiresAt) {
      setRemainingMs(null);
      return;
    }
    const target = new Date(expiresAt).getTime();
    if (!Number.isFinite(target)) {
      setRemainingMs(null);
      return;
    }

    const tick = () => {
      const diff = Math.max(0, target - Date.now());
      setRemainingMs(diff);
      if (diff === 0 && !autoRetriedRef.current) {
        autoRetriedRef.current = true;
        onRetry();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [expiresAt, onRetry]);

  return (
    <div
      className="flex min-h-screen flex-col text-white"
      style={{
        background:
          'linear-gradient(180deg, #3b080c 0%, #160406 28%, #070708 62%, #000000 100%)',
      }}
    >
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-20 max-w-6xl items-center px-6 sm:px-10">
          <div className="flex items-center gap-2.5">
            <BrandFMark size={28} />
            <span className="text-2xl font-black tracking-tight text-[#E50914] uppercase">
              {APP_INFO.appName}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center px-6 py-12">
        <div className="space-y-6">
          <div className="space-y-2.5">
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-[34px]">
              {heading}
            </h1>
            <p className="text-sm leading-relaxed text-zinc-300">
              {reason?.trim()
                ? reason.trim()
                : email
                  ? `Akun ${email} saat ini tidak dapat mengakses FX Movie.`
                  : 'Akun kamu saat ini tidak dapat mengakses FX Movie.'}
            </p>
          </div>

          {remainingMs !== null || durationText ? (
            <div className="border-l-2 border-[#E50914] pl-4">
              <p className="font-mono text-lg font-bold tracking-tight text-white tabular-nums">
                {remainingMs !== null
                  ? remainingMs > 0
                    ? formatCountdown(remainingMs)
                    : 'Memulihkan akses...'
                  : `Selama ${durationText}`}
              </p>
            </div>
          ) : null}

          <div className="space-y-3 pt-2">
            <button
              type="button"
              disabled={isChecking}
              onClick={onRetry}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-[#E50914] text-sm font-bold text-white transition hover:bg-[#c80812] disabled:opacity-60 cursor-pointer"
            >
              {isChecking ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex h-11 w-full items-center justify-center rounded-md text-sm font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              Ganti Akun
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
