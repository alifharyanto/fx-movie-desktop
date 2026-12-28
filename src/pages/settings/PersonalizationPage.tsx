import { ArrowLeft, Loader2, RefreshCw, SlidersHorizontal, Trash2 } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { apiDelete, apiGet, apiPatch } from '@/services/api';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore } from '@/store/settingsStore';

interface PersonalizationState {
  status: 'none' | 'pending' | 'completed' | 'skipped';
  enabled: boolean;
  selectedGenres: Array<{ id: string; label: string }>;
  historyTitles: string[];
  aiSummary: string | null;
}

export function PersonalizationPage() {
  const navigate = useNavigate();
  const language = useSettingsStore((s) => s.language);
  const theme = useSettingsStore((s) => s.theme);
  const isEn = language === 'en';
  const isLight = theme === 'light';
  const loadCatalog = useMediaStore((s) => s.loadCatalog);

  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<PersonalizationState>({
    status: 'none',
    enabled: false,
    selectedGenres: [],
    historyTitles: [],
    aiSummary: null,
  });

  const [transitionTitle, setTransitionTitle] = useState<string | null>(null);
  const [transitionSub, setTransitionSub] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const fetchState = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await apiGet<PersonalizationState>('/movies/me/personalization');
      setState({
        status: data.status ?? 'none',
        enabled: Boolean(data.enabled),
        selectedGenres: Array.isArray(data.selectedGenres) ? data.selectedGenres : [],
        historyTitles: Array.isArray(data.historyTitles) ? data.historyTitles : [],
        aiSummary: data.aiSummary ?? null,
      });
    } catch {
      // Abaikan
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  const handleToggle = async (nextEnabled: boolean) => {
    setTransitionTitle(
      isEn ? 'Updating your personalization' : 'Mengubah alur personalisasi',
    );
    setTransitionSub(
      nextEnabled
        ? isEn
          ? 'Reviewing your watch history & refreshing recommendations...'
          : 'Menganalisis riwayat tontonanmu & menyusun rekomendasi baru...'
        : isEn
          ? 'Switching your home feed back to the default catalog...'
          : 'Mengembalikan beranda ke katalog standar FX Movie...',
    );

    try {
      await apiPatch(
        '/movies/me/personalization/toggle',
        { enabled: nextEnabled, lang: language },
        { timeoutMs: 35_000 },
      );
      setTransitionSub(
        isEn ? 'Refreshing your home screen...' : 'Menyegarkan tampilan beranda...',
      );
      await loadCatalog().catch(() => {});
      await new Promise((r) => setTimeout(r, 550));
      navigate('/', { replace: true });
    } catch {
      setTransitionTitle(null);
    }
  };

  const handleDeletePersonalization = async () => {
    setConfirmDelete(false);
    setTransitionTitle(
      isEn ? 'Resetting your home feed' : 'Menghapus personalisasi saya',
    );
    setTransitionSub(
      isEn
        ? 'Restoring the default catalog for your account...'
        : 'Mengembalikan seluruh rekomendasi ke tampilan standar...',
    );

    try {
      await apiDelete('/movies/me/personalization');
      await loadCatalog().catch(() => {});
      await new Promise((r) => setTimeout(r, 550));
      navigate('/', { replace: true });
    } catch {
      setTransitionTitle(null);
    }
  };

  // Full-screen cinematic Netflix transition saat toggle ON/OFF atau hapus personalisasi
  if (transitionTitle) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black text-white">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[42vh]"
          style={{
            background:
              'radial-gradient(ellipse 65% 100% at 50% 0%, rgba(229,9,20,0.22) 0%, rgba(0,0,0,0) 75%)',
          }}
        />
        <div className="relative z-10 flex flex-col items-center gap-6 px-6 text-center">
          <div className="relative flex h-28 w-28 items-center justify-center">
            <div className="absolute inset-0 animate-spin rounded-full border-2 border-white/10 border-t-[#E50914]" />
            <BrandFMark size={46} />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {transitionTitle}
            </h1>
            <p className="max-w-md text-sm text-zinc-400">{transitionSub}</p>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-10 flex justify-center gap-3 overflow-hidden px-8 opacity-35">
          {Array.from({ length: 7 }).map((_, i) => (
            <div
              key={i}
              className="h-24 w-44 shrink-0 animate-pulse rounded-md bg-zinc-900"
              style={{ animationDelay: `${i * 120}ms` }}
            />
          ))}
        </div>
      </div>
    );
  }

  const cardClass = `rounded-xl border ${
    isLight ? 'border-zinc-200 bg-white' : 'border-white/10 bg-[#14141a]'
  }`;

  return (
    <div
      className={`min-h-screen px-6 pb-20 pt-24 lg:px-10 ${
        isLight ? 'bg-[#f4f4f7] text-zinc-950' : 'bg-black text-white'
      }`}
    >
      <div className="mx-auto max-w-[760px] space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className={`rounded-full p-2 transition cursor-pointer ${
              isLight ? 'hover:bg-zinc-200' : 'hover:bg-white/10'
            }`}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-extrabold">
              {isEn ? 'Personalization' : 'Personalisasi'}
            </h1>
            <p className="text-xs text-zinc-500">
              {isEn
                ? 'Control how FX Movie tailors your home recommendations.'
                : 'Atur bagaimana FX Movie menyesuaikan rekomendasi di berandamu.'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-[#E50914]" />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Toggle ON/OFF */}
            <div className={`${cardClass} p-5`}>
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-bold">
                    {isEn ? 'Personalized Home Feed' : 'Rekomendasi Berdasarkan Selera & Riwayat'}
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-400">
                    {state.enabled
                      ? isEn
                        ? 'Active — recommendations adapt to your chosen genres and watch history.'
                        : 'Aktif — daftar film menyesuaikan genre pilihan serta riwayat tontonanmu.'
                      : isEn
                        ? 'Off — showing the standard FX Movie catalog.'
                        : 'Nonaktif — menampilkan katalog standar FX Movie untuk semua penonton.'}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={state.enabled}
                  onClick={() => void handleToggle(!state.enabled)}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition cursor-pointer ${
                    state.enabled ? 'bg-[#E50914]' : isLight ? 'bg-zinc-300' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      state.enabled ? 'left-6' : 'left-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Ringkasan Selera & Riwayat */}
            <div className={`${cardClass} space-y-4 p-5`}>
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#E50914]" />
                <h2 className="text-sm font-bold">
                  {isEn ? 'Your Taste Profile' : 'Ringkasan Selera Saat Ini'}
                </h2>
              </div>

              {state.aiSummary && state.enabled ? (
                <p className={`text-xs leading-relaxed ${isLight ? 'text-zinc-600' : 'text-zinc-300'}`}>
                  {state.aiSummary}
                </p>
              ) : null}

              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  {isEn ? 'Selected Genres' : 'Genre Pilihan'}
                </div>
                {state.selectedGenres.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {state.selectedGenres.map((g) => (
                      <span
                        key={g.id}
                        className="rounded-full border border-[#E50914]/40 bg-[#E50914]/15 px-3 py-1 text-xs font-semibold text-white"
                      >
                        {g.label}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">
                    {isEn ? 'No genres selected yet.' : 'Belum ada genre pilihan tersimpan.'}
                  </p>
                )}
              </div>

              <div className="space-y-2 border-t border-white/5 pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  {isEn ? 'Learned from Watch History' : 'Dipelajari dari Riwayat Tontonan'}
                </div>
                {state.historyTitles.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {state.historyTitles.slice(0, 8).map((title) => (
                      <span
                        key={title}
                        className={`rounded-md px-2.5 py-1 text-xs ${
                          isLight ? 'bg-zinc-100 text-zinc-700' : 'bg-white/10 text-zinc-300'
                        }`}
                      >
                        {title}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">
                    {isEn
                      ? 'Start watching titles so recommendations can adapt automatically.'
                      : 'Tonton beberapa film atau serial agar rekomendasi makin sesuai.'}
                  </p>
                )}
              </div>
            </div>

            {/* Tombol Aksi */}
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => navigate('/onboarding')}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#E50914] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#c80812] cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
                {isEn ? 'Update Favorite Genres' : 'Atur Ulang Genre Favorit'}
              </button>

              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className={`flex items-center justify-center gap-2 rounded-lg border px-5 py-3 text-sm font-semibold text-red-400 transition cursor-pointer ${
                  isLight
                    ? 'border-red-200 bg-red-50 hover:bg-red-100'
                    : 'border-red-500/30 bg-red-500/10 hover:bg-red-500/20'
                }`}
              >
                <Trash2 className="h-4 w-4" />
                {isEn ? 'Delete My Personalization' : 'Hapus Personalisasi Saya'}
              </button>
            </div>
          </div>
        )}
      </div>

      {confirmDelete ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setConfirmDelete(false)}
        >
          <div
            className="w-full max-w-sm space-y-4 rounded-2xl border border-white/15 bg-[#18181f] p-6 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold">
              {isEn ? 'Delete your personalization?' : 'Hapus personalisasi saya?'}
            </h3>
            <p className="text-xs leading-relaxed text-zinc-400">
              {isEn
                ? 'Your saved genre preferences will be removed and your home feed will return to the default FX Movie catalog.'
                : 'Seluruh preferensi genre tersimpan akan dihapus dan beranda kembali ke katalog standar FX Movie seperti semula.'}
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10 cursor-pointer"
              >
                {isEn ? 'Cancel' : 'Batal'}
              </button>
              <button
                type="button"
                onClick={() => void handleDeletePersonalization()}
                className="rounded-lg bg-[#E50914] px-4 py-2 text-xs font-bold text-white hover:bg-[#c80812] cursor-pointer"
              >
                {isEn ? 'Delete & Reset' : 'Hapus & Reset'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
