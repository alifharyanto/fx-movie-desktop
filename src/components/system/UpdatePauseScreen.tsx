import { Loader2 } from 'lucide-react';
import React from 'react';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { openExternalUrl } from '@/lib/http';
import { APP_INFO } from '@/lib/information';
import type { RemoteAppConfig } from '@/store/appControlStore';

export function UpdatePauseScreen({
  config,
  isChecking,
  onRetry,
}: {
  config: RemoteAppConfig;
  isChecking: boolean;
  onRetry: () => void;
}) {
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
              {config.updateTitle || 'Perbarui untuk melanjutkan'}
            </h1>
            <p className="text-sm leading-relaxed text-zinc-300">
              {config.updateMessage ||
                'Versi FX Movie yang kamu gunakan sudah tidak didukung. Pasang versi terbaru agar bisa kembali menonton.'}
            </p>
          </div>

          <p className="text-xs text-zinc-400">
            Versi kamu <span className="font-mono text-zinc-200">{APP_INFO.version}</span>
            {'  ·  '}
            Versi terbaru <span className="font-mono text-white">{config.latestVersion}</span>
            {config.fileSize ? `  ·  ${config.fileSize}` : ''}
          </p>

          {config.releaseNotes ? (
            <div className="border-l-2 border-[#E50914] pl-4 text-xs leading-relaxed text-zinc-300 whitespace-pre-line">
              {config.releaseNotes}
            </div>
          ) : null}

          <div className="space-y-3 pt-2">
            <button
              type="button"
              disabled={!config.downloadUrl.trim()}
              onClick={() => openExternalUrl(config.downloadUrl)}
              className="flex h-12 w-full items-center justify-center rounded-md bg-[#E50914] text-sm font-bold text-white transition hover:bg-[#c80812] disabled:bg-zinc-700 disabled:text-zinc-400 cursor-pointer"
            >
              {config.downloadUrl.trim() ? 'Perbarui Sekarang' : 'Tautan belum tersedia'}
            </button>

            <button
              type="button"
              disabled={isChecking}
              onClick={onRetry}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-md text-sm font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              {isChecking ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Periksa Kembali
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
