import { ArrowLeft, ChevronRight, Globe, Moon, SlidersHorizontal, Sun } from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { LiquidGlassSwitch } from '@/components/ui/LiquidGlassSwitch';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore, useT } from '@/store/settingsStore';

export function CustomizePage() {
  const navigate = useNavigate();
  const t = useT();
  const {
    language,
    theme,
    heroAutoRotate,
    liquidGlassEnabled,
    setLanguage,
    setTheme,
    setHeroAutoRotate,
    setLiquidGlassEnabled,
  } = useSettingsStore();
  const loadCatalog = useMediaStore((s) => s.loadCatalog);

  const isEn = language === 'en';
  const isLight = theme === 'light';

  const [betaModalOpen, setBetaModalOpen] = useState(false);
  const [transitionTitle, setTransitionTitle] = useState<string | null>(null);
  const [transitionSub, setTransitionSub] = useState('');

  const runTransition = (opts: {
    title: string;
    sub: string;
    nextSub: string;
    apply: () => void;
  }) => {
    setTransitionTitle(opts.title);
    setTransitionSub(opts.sub);
    setTimeout(() => opts.apply(), 180);
    setTimeout(() => setTransitionSub(opts.nextSub), 620);
    setTimeout(() => {
      setTransitionTitle(null);
      navigate('/', { replace: true });
    }, 1150);
  };

  const handleToggleGlass = (next: boolean) => {
    if (next) {
      setBetaModalOpen(true);
      return;
    }
    runTransition({
      title: isEn ? 'Restoring default appearance' : 'Mengembalikan tampilan standar',
      sub: isEn
        ? 'Turning off glass effects and restoring solid surfaces...'
        : 'Menonaktifkan efek kaca dan memuat tampilan semula...',
      nextSub: isEn ? 'Refreshing your home screen...' : 'Menyegarkan tampilan beranda...',
      apply: () => setLiquidGlassEnabled(false),
    });
  };

  const handleToggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    runTransition({
      title:
        nextTheme === 'light'
          ? isEn
            ? 'Applying light theme'
            : 'Menerapkan tema terang'
          : isEn
            ? 'Applying dark theme'
            : 'Menerapkan tema gelap',
      sub:
        nextTheme === 'light'
          ? isEn
            ? 'Adjusting colors for the light interface...'
            : 'Menyesuaikan warna antarmuka untuk mode terang...'
          : isEn
            ? 'Adjusting colors for the dark interface...'
            : 'Menyesuaikan warna antarmuka untuk mode gelap...',
      nextSub: isEn ? 'Refreshing your home screen...' : 'Menyegarkan tampilan beranda...',
      apply: () => setTheme(nextTheme),
    });
  };

  const handleToggleLanguage = () => {
    const nextLang = language === 'id' ? 'en' : 'id';
    runTransition({
      title:
        nextLang === 'en' ? 'Applying English language' : 'Menerapkan Bahasa Indonesia',
      sub:
        nextLang === 'en'
          ? 'Updating menus and movie titles to English...'
          : 'Memperbarui menu dan judul film ke Bahasa Indonesia...',
      nextSub: isEn ? 'Refreshing your home screen...' : 'Menyegarkan tampilan beranda...',
      apply: () => {
        setLanguage(nextLang);
        void loadCatalog().catch(() => {});
      },
    });
  };

  if (transitionTitle) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black px-8 text-center text-white">
        <div
          className="pointer-events-none absolute top-0 left-0 right-0 h-80"
          style={{
            background: 'linear-gradient(180deg, rgba(229,9,20,0.22) 0%, rgba(0,0,0,0) 100%)',
          }}
        />
        <div className="relative mb-6 flex h-24 w-24 items-center justify-center">
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-white/15 border-t-[#E50914] border-r-[#E50914]" />
          <BrandFMark size={44} />
        </div>
        <h2 className="text-xl font-extrabold">{transitionTitle}</h2>
        <p className="mt-2 max-w-sm text-sm text-zinc-400">{transitionSub}</p>
      </div>
    );
  }

  const cardClass = isLight
    ? 'fx-glass-surface rounded-xl border border-zinc-200 bg-white'
    : 'fx-glass-surface rounded-xl border border-white/10 bg-[#121218]';

  const rowClass = isLight
    ? 'flex items-center justify-between gap-4 px-5 py-4 hover:bg-zinc-50 transition'
    : 'flex items-center justify-between gap-4 px-5 py-4 hover:bg-white/5 transition';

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
          <h1 className="text-2xl font-extrabold">
            {isEn ? 'Personalization' : 'Personalisasi'}
          </h1>
        </div>

        <section className="space-y-2.5">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-zinc-500">
            {isEn ? 'Display' : 'Tampilan'}
          </h2>
          <div className={`${cardClass} divide-y ${isLight ? 'divide-zinc-100' : 'divide-white/5'}`}>
            {/* Tema */}
            <button
              type="button"
              onClick={handleToggleTheme}
              className={`${rowClass} w-full text-left cursor-pointer`}
            >
              <div className="flex items-center gap-3">
                {isLight ? (
                  <Sun className="h-5 w-5 text-zinc-500" />
                ) : (
                  <Moon className="h-5 w-5 text-zinc-400" />
                )}
                <div>
                  <p className="text-sm font-medium">{t.settings.theme}</p>
                  <p className="text-xs text-zinc-500">
                    {theme === 'dark' ? t.settings.dark : t.settings.light}
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-zinc-400">
                {theme === 'dark' ? (isEn ? 'Dark' : 'Gelap') : isEn ? 'Light' : 'Terang'}
              </span>
            </button>

            {/* Liquid Glass BETA */}
            <div className={rowClass}>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium">Liquid Glass</p>
                  <span className="rounded border border-[#E50914]/50 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#E50914]">
                    BETA
                  </span>
                </div>
                <p className="text-xs text-zinc-500">
                  {isEn
                    ? 'Translucent frosted glass across header, pills, buttons & inputs'
                    : 'Gaya kaca buram transparan di header, navigasi, tombol & input'}
                </p>
              </div>
              <LiquidGlassSwitch
                checked={liquidGlassEnabled}
                onChange={handleToggleGlass}
              />
            </div>

            {/* Rotasi Hero Otomatis */}
            <div className={rowClass}>
              <div>
                <p className="text-sm font-medium">{t.settings.autoHero}</p>
                <p className="text-xs text-zinc-500">{t.settings.autoHeroSub}</p>
              </div>
              <LiquidGlassSwitch
                checked={heroAutoRotate}
                onChange={setHeroAutoRotate}
              />
            </div>
          </div>
        </section>

        <section className="space-y-2.5">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-zinc-500">
            {isEn ? 'Preferences' : 'Preferensi'}
          </h2>
          <div className={`${cardClass} divide-y ${isLight ? 'divide-zinc-100' : 'divide-white/5'}`}>
            {/* Bahasa */}
            <button
              type="button"
              onClick={handleToggleLanguage}
              className={`${rowClass} w-full text-left cursor-pointer`}
            >
              <div className="flex items-center gap-3">
                <Globe className="h-5 w-5 text-zinc-400" />
                <div>
                  <p className="text-sm font-medium">{t.settings.language}</p>
                  <p className="text-xs text-zinc-500">
                    {language === 'id' ? 'Bahasa Indonesia' : 'English'}
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold">{language === 'id' ? 'ID' : 'EN'}</span>
            </button>

            {/* Selera Tontonan */}
            <button
              type="button"
              onClick={() => navigate('/settings/personalization')}
              className={`${rowClass} w-full text-left cursor-pointer`}
            >
              <div className="flex items-center gap-3">
                <SlidersHorizontal className="h-5 w-5 text-[#E50914]" />
                <div>
                  <p className="text-sm font-medium">
                    {isEn ? 'Taste Preferences' : 'Selera Tontonan'}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {isEn
                      ? 'Manage, toggle, or reset home recommendations'
                      : 'Kelola, aktifkan, atau hapus personalisasi beranda'}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-zinc-500" />
            </button>
          </div>
        </section>
      </div>

      {/* Modal Konfirmasi Liquid Glass BETA */}
      {betaModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 sm:items-center sm:p-4"
          onClick={() => setBetaModalOpen(false)}
        >
          <div
            className={`w-full max-w-md rounded-t-2xl border p-6 sm:rounded-2xl ${
              isLight
                ? 'border-zinc-200 bg-white text-zinc-950'
                : 'border-white/10 bg-[#1a1a1f] text-white'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-extrabold">
                {isEn
                  ? 'Enable Liquid Glass?'
                  : 'Aktifkan tampilan Liquid Glass?'}
              </h3>
              <span className="rounded border border-[#E50914]/50 px-1.5 py-0.5 text-[10px] font-extrabold text-[#E50914]">
                BETA
              </span>
            </div>
            <p className={`mt-2.5 text-sm leading-relaxed ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
              {isEn
                ? 'Frosted glass and blur effects are still in beta. On some devices, performance may feel slightly slower or less smooth.'
                : 'Efek kaca buram dan blur masih dalam tahap beta. Pada beberapa perangkat, tampilan ini mungkin terasa agak lambat atau kurang mulus.'}
            </p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setBetaModalOpen(false)}
                className={`h-11 flex-1 rounded-lg text-sm font-bold cursor-pointer ${
                  isLight ? 'bg-zinc-200 text-zinc-900' : 'bg-[#2a2a32] text-white'
                }`}
              >
                {isEn ? 'No' : 'Tidak'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setBetaModalOpen(false);
                  runTransition({
                    title: isEn ? 'Applying Liquid Glass' : 'Menerapkan tampilan Liquid Glass',
                    sub: isEn
                      ? 'Preparing frosted glass & blur across the app...'
                      : 'Menyiapkan efek kaca & blur pada seluruh antarmuka...',
                    nextSub: isEn
                      ? 'Refreshing your home screen...'
                      : 'Menyegarkan tampilan beranda...',
                    apply: () => setLiquidGlassEnabled(true),
                  });
                }}
                className="h-11 flex-1 rounded-lg bg-[#E50914] text-sm font-bold text-white cursor-pointer hover:bg-[#c80812]"
              >
                {isEn ? 'Yes' : 'Iya'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
