import { ArrowLeft } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandFMark } from '@/components/ui/BrandFMark';
import {
  APP_INFO,
  type AppInfoConfig,
  type AppInfoRow,
  getAppInformationRows,
} from '@/lib/information';
import { apiGet } from '@/services/api';
import { useSettingsStore, useT } from '@/store/settingsStore';

export function AboutPage() {
  const navigate = useNavigate();
  const t = useT();
  const { language, theme } = useSettingsStore();
  const isLight = theme === 'light';

  const [info, setInfo] = useState<AppInfoConfig>(APP_INFO);
  const [rows, setRows] = useState<AppInfoRow[]>(() => getAppInformationRows(language));

  useEffect(() => {
    let active = true;
    setRows(getAppInformationRows(language));
    apiGet<{ info: AppInfoConfig; rows: AppInfoRow[] }>(
      `/apps/fx-movie-apk/info?platform=windows&lang=${language}`,
      { auth: false },
    )
      .then(({ data }) => {
        if (!active) return;
        if (data.info) setInfo(data.info);
        if (Array.isArray(data.rows) && data.rows.length > 0) setRows(data.rows);
      })
      .catch(() => {
        // Fallback otomatis ke konfigurasi lokal saat offline
      });
    return () => {
      active = false;
    };
  }, [language]);

  return (
    <div
      className={`min-h-screen px-6 pb-20 pt-24 lg:px-10 ${
        isLight ? 'bg-[#f4f4f7] text-zinc-950' : 'bg-black text-white'
      }`}
    >
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="rounded-full p-2 hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-2xl font-extrabold">{t.settings.aboutApp}</h1>
        </div>

        <div
          className={`flex flex-col items-center gap-3 rounded-2xl border p-8 text-center ${
            isLight ? 'border-zinc-200 bg-white' : 'border-white/10 bg-[#121218]'
          }`}
        >
          <BrandFMark size={56} />
          <h2 className="text-xl font-black">{info.appName}</h2>
          <p className="text-sm text-zinc-400">{info.tagline}</p>
          {info.description ? (
            <p className="max-w-md text-xs text-zinc-500">{info.description}</p>
          ) : null}
        </div>

        <div
          className={`divide-y rounded-2xl border ${
            isLight
              ? 'divide-zinc-100 border-zinc-200 bg-white'
              : 'divide-white/5 border-white/10 bg-[#121218]'
          }`}
        >
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
              <span className="text-zinc-500">{row.label}</span>
              <span className={row.mono ? 'font-mono text-xs' : 'font-medium'}>{row.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
