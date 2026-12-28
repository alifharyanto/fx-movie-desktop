import {
  ArrowLeft,
  ChevronRight,
  Globe,
  Info,
  KeyRound,
  Laptop,
  Mail,
  Moon,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiDelete, apiGet } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore, useT } from '@/store/settingsStore';
import type { DesktopDeviceInfo } from '@/types/electron';

interface SessionItem {
  id: string;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  isCurrent?: boolean;
}

export function SettingsPage() {
  const navigate = useNavigate();
  const t = useT();
  const { language, theme, heroAutoRotate, setLanguage, setTheme, setHeroAutoRotate } =
    useSettingsStore();
  const user = useAuthStore((s) => s.user);
  const isLight = theme === 'light';

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [deviceInfo, setDeviceInfo] = useState<DesktopDeviceInfo | null>(null);

  const loadSessions = async () => {
    setLoadingSessions(true);
    try {
      const { data } = await apiGet<{ sessions: SessionItem[] }>('/users/me/sessions');
      setSessions(data.sessions ?? []);
    } catch {
      // Abaikan
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    void loadSessions();
    if (window.fxDesktop?.getDeviceInfo) {
      void window.fxDesktop.getDeviceInfo().then(setDeviceInfo);
    }
  }, []);

  const cardClass = isLight
    ? 'rounded-xl border border-zinc-200 bg-white'
    : 'rounded-xl border border-white/10 bg-[#121218]';

  const rowClass = isLight
    ? 'flex items-center justify-between px-5 py-4 hover:bg-zinc-50 transition'
    : 'flex items-center justify-between px-5 py-4 hover:bg-white/5 transition';

  return (
    <div
      className={`min-h-screen px-6 pb-20 pt-24 lg:px-10 ${
        isLight ? 'bg-[#f4f4f7] text-zinc-950' : 'bg-black text-white'
      }`}
    >
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="rounded-full p-2 hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-2xl font-extrabold">{t.settings.title}</h1>
        </div>

        {/* 1. Tampilan & Kustomisasi */}
        <section className="space-y-2.5">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-zinc-500">
            {t.settings.appearance}
          </h2>
          <div className={`${cardClass} divide-y ${isLight ? 'divide-zinc-100' : 'divide-white/5'}`}>
            <div className={rowClass}>
              <div className="flex items-center gap-3">
                <Globe className="h-5 w-5 text-zinc-400" />
                <span className="text-sm font-medium">{t.settings.language}</span>
              </div>
              <div className="flex gap-1.5">
                {(['id', 'en'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                      language === lang
                        ? 'bg-[#E50914] text-white'
                        : isLight
                          ? 'bg-zinc-100 text-zinc-700'
                          : 'bg-zinc-800 text-zinc-300'
                    }`}
                  >
                    {lang === 'id' ? 'Indonesia' : 'English'}
                  </button>
                ))}
              </div>
            </div>

            <div className={rowClass}>
              <div className="flex items-center gap-3">
                {isLight ? <Sun className="h-5 w-5 text-zinc-500" /> : <Moon className="h-5 w-5 text-zinc-400" />}
                <span className="text-sm font-medium">{t.settings.theme}</span>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                    theme === 'dark' ? 'bg-[#E50914] text-white' : 'bg-zinc-200 text-zinc-700'
                  }`}
                >
                  {t.settings.dark}
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                    theme === 'light' ? 'bg-[#E50914] text-white' : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  {t.settings.light}
                </button>
              </div>
            </div>

            <div className={rowClass}>
              <div>
                <p className="text-sm font-medium">{t.settings.autoHero}</p>
                <p className="text-xs text-zinc-500">{t.settings.autoHeroSub}</p>
              </div>
              <input
                type="checkbox"
                checked={heroAutoRotate}
                onChange={(e) => setHeroAutoRotate(e.target.checked)}
                className="h-4.5 w-4.5 accent-[#E50914] cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => navigate('/settings/personalization')}
              className={`${rowClass} w-full text-left cursor-pointer`}
            >
              <div className="flex items-center gap-3">
                <SlidersHorizontal className="h-5 w-5 text-[#E50914]" />
                <div>
                  <span className="block text-sm font-medium">
                    {language === 'en' ? 'Taste Preferences' : 'Selera Tontonan'}
                  </span>
                  <span className="block text-xs text-zinc-500">
                    {language === 'en'
                      ? 'Manage or reset your home personalization'
                      : 'Kelola, aktifkan, atau hapus personalisasi beranda'}
                  </span>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-zinc-500" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/settings/about')}
              className={`${rowClass} w-full text-left cursor-pointer`}
            >
              <div className="flex items-center gap-3">
                <Info className="h-5 w-5 text-zinc-400" />
                <span className="text-sm font-medium">{t.settings.aboutApp}</span>
              </div>
              <ChevronRight className="h-4 w-4 text-zinc-500" />
            </button>
          </div>
        </section>

        {/* 2. Sesi Login Realtime */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              {t.settings.sessions}
            </h2>
            <button
              type="button"
              onClick={() => void loadSessions()}
              className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingSessions ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
          <div className={`${cardClass} divide-y ${isLight ? 'divide-zinc-100' : 'divide-white/5'}`}>
            {sessions.length === 0 ? (
              <p className="px-5 py-4 text-xs text-zinc-500">Belum ada sesi aktif yang terbaca.</p>
            ) : (
              sessions.map((s) => (
                <div key={s.id} className={rowClass}>
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-sm font-medium">
                      {s.userAgent || 'Perangkat'} {s.isCurrent ? '(Saat ini)' : ''}
                    </p>
                    <p className="text-xs text-zinc-500">
                      IP: {s.ip || '-'} • {new Date(s.createdAt).toLocaleString('id-ID')}
                    </p>
                  </div>
                  {!s.isCurrent ? (
                    <button
                      type="button"
                      onClick={() => {
                        void apiDelete(`/users/me/sessions/${s.id}`).then(() => loadSessions());
                      }}
                      className="rounded-lg border border-red-500/30 px-2.5 py-1 text-xs text-red-400 hover:bg-red-500/15 cursor-pointer"
                    >
                      Putuskan
                    </button>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </section>

        {/* 3. Perangkat */}
        <section className="space-y-2.5">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-zinc-500">
            {t.settings.device}
          </h2>
          <div className={`${cardClass} p-5`}>
            <div className="flex items-start gap-3">
              <Laptop className="mt-0.5 h-5 w-5 text-zinc-400" />
              <div className="space-y-1 text-xs text-zinc-400">
                <p className={`text-sm font-semibold ${isLight ? 'text-zinc-900' : 'text-white'}`}>
                  {deviceInfo ? `${deviceInfo.hostname} (${deviceInfo.platform})` : 'Windows Desktop Browser'}
                </p>
                {deviceInfo ? (
                  <>
                    <p>OS Build: {deviceInfo.osVersion} • {deviceInfo.arch}</p>
                    <p>CPU: {deviceInfo.cpuModel}</p>
                    <p>RAM: {deviceInfo.totalMemoryGb} GB</p>
                    <p>Electron: {deviceInfo.electronVersion} • Chromium: {deviceInfo.chromeVersion}</p>
                  </>
                ) : (
                  <p>User Agent: {navigator.userAgent}</p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Keamanan & Akun (di paling bawah) */}
        <section className="space-y-2.5">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-zinc-500">
            {t.settings.account}
          </h2>
          <div className={`${cardClass} divide-y ${isLight ? 'divide-zinc-100' : 'divide-white/5'}`}>
            <button
              type="button"
              onClick={() => navigate('/settings/change-password')}
              className={`${rowClass} w-full text-left cursor-pointer`}
            >
              <div className="flex items-center gap-3">
                <KeyRound className="h-5 w-5 text-zinc-400" />
                <span className="text-sm font-medium">{t.settings.changePassword}</span>
              </div>
              <ChevronRight className="h-4 w-4 text-zinc-500" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/settings/change-email')}
              className={`${rowClass} w-full text-left cursor-pointer`}
            >
              <div className="flex items-center gap-3">
                <Mail className="h-5 w-5 text-zinc-400" />
                <div>
                  <p className="text-sm font-medium">{t.settings.changeEmail}</p>
                  <p className="text-xs text-zinc-500">{user.email}</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-zinc-500" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/settings/delete-account')}
              className={`${rowClass} w-full text-left text-red-400 cursor-pointer`}
            >
              <div className="flex items-center gap-3">
                <Trash2 className="h-5 w-5" />
                <span className="text-sm font-medium">{t.settings.deleteAccount}</span>
              </div>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
