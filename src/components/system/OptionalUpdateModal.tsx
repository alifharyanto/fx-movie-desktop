import React from 'react';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { openExternalUrl } from '@/lib/http';
import { APP_INFO } from '@/lib/information';
import type { RemoteAppConfig } from '@/store/appControlStore';

export function OptionalUpdateModal({
  config,
  onDismiss,
}: {
  config: RemoteAppConfig;
  onDismiss: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-[420px] overflow-hidden rounded-xl bg-[#141414] text-white shadow-2xl border border-white/10">
        <div className="h-1 w-full bg-[#E50914]" />

        <div className="space-y-5 p-7">
          <div className="flex items-center gap-2.5">
            <BrandFMark size={24} />
            <span className="text-sm font-black tracking-tight text-[#E50914] uppercase">
              {APP_INFO.appName}
            </span>
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-extrabold leading-tight tracking-tight">
              {config.updateTitle || 'Ada versi baru'}
            </h2>
            <p className="text-xs text-zinc-400">
              Versi {APP_INFO.version} ke {config.latestVersion}
              {config.fileSize ? `  ·  ${config.fileSize}` : ''}
            </p>
          </div>

          <p className="text-sm leading-relaxed text-zinc-300">
            {config.updateMessage ||
              'Pembaruan terbaru sudah siap dengan tampilan lebih halus dan perbaikan performa.'}
          </p>

          {config.releaseNotes ? (
            <div className="max-h-32 overflow-y-auto border-l-2 border-[#E50914] pl-3.5 text-xs leading-relaxed text-zinc-300 whitespace-pre-line">
              {config.releaseNotes}
            </div>
          ) : null}

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={!config.downloadUrl.trim()}
              onClick={() => {
                if (config.downloadUrl.trim()) openExternalUrl(config.downloadUrl);
                onDismiss();
              }}
              className="flex h-11 w-full items-center justify-center rounded-md bg-[#E50914] text-sm font-bold text-white transition hover:bg-[#c80812] disabled:bg-zinc-700 cursor-pointer"
            >
              Unduh Pembaruan
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="flex h-10 w-full items-center justify-center rounded-md text-sm font-semibold text-zinc-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              Nanti saja
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
