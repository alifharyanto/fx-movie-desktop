import { ArrowLeft, ArrowRight, Check, Clapperboard, Film, Tv } from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { APP_INFO } from '@/lib/information';
import { apiPost } from '@/services/api';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore } from '@/store/settingsStore';

type Step = 'q_genre' | 'q_region' | 'q_format' | 'processing' | 'done';

interface GenreChoice {
  id: string;
  labelId: string;
  labelEn: string;
  mediaType: 'movie' | 'tv' | 'mixed';
  genreIds: number[];
  originCountry?: string;
}

const GENRE_CHOICES: GenreChoice[] = [
  { id: 'drakor', labelId: 'Drama Korea', labelEn: 'Korean Drama', mediaType: 'tv', genreIds: [18], originCountry: 'KR' },
  { id: 'film-indo', labelId: 'Film Indonesia', labelEn: 'Indonesian Cinema', mediaType: 'movie', genreIds: [18], originCountry: 'ID' },
  { id: 'aksi', labelId: 'Laga & Petualangan', labelEn: 'Action & Adventure', mediaType: 'movie', genreIds: [28, 12] },
  { id: 'horor', labelId: 'Horor & Supranatural', labelEn: 'Horror & Supernatural', mediaType: 'movie', genreIds: [27] },
  { id: 'romansa', labelId: 'Romansa', labelEn: 'Romance', mediaType: 'movie', genreIds: [10749] },
  { id: 'thriller', labelId: 'Thriller & Plot Twist', labelEn: 'Thriller & Plot Twist', mediaType: 'movie', genreIds: [53, 9648] },
  { id: 'anime', labelId: 'Anime Jepang', labelEn: 'Japanese Anime', mediaType: 'tv', genreIds: [16], originCountry: 'JP' },
  { id: 'komedi', labelId: 'Komedi', labelEn: 'Comedy', mediaType: 'movie', genreIds: [35] },
  { id: 'scifi', labelId: 'Fiksi Ilmiah & Fantasi', labelEn: 'Sci-Fi & Fantasy', mediaType: 'movie', genreIds: [878, 14] },
  { id: 'kriminal', labelId: 'Kriminal & Misteri', labelEn: 'Crime & Mystery', mediaType: 'mixed', genreIds: [80, 9648] },
  { id: 'drama-intl', labelId: 'Drama Internasional', labelEn: 'International Drama', mediaType: 'tv', genreIds: [18] },
  { id: 'keluarga', labelId: 'Keluarga & Animasi', labelEn: 'Family & Animation', mediaType: 'movie', genreIds: [10751, 16] },
  { id: 'sejarah', labelId: 'Kisah Nyata & Sejarah', labelEn: 'True Story & History', mediaType: 'movie', genreIds: [36] },
  { id: 'dokumenter', labelId: 'Dokumenter', labelEn: 'Documentaries', mediaType: 'movie', genreIds: [99] },
];

const REGION_CHOICES = [
  { id: 'ID', labelId: 'Indonesia', labelEn: 'Indonesia', subId: 'Bioskop & serial lokal', subEn: 'Local hits & series' },
  { id: 'KR', labelId: 'Korea Selatan', labelEn: 'South Korea', subId: 'Drakor & film Korea', subEn: 'K-Dramas & Korean film' },
  { id: 'JP', labelId: 'Jepang', labelEn: 'Japan', subId: 'Anime & live action', subEn: 'Anime & Japanese film' },
  { id: 'ASIA', labelId: 'Asia Lainnya', labelEn: 'Other Asian', subId: 'Thailand, Mandarin & Taiwan', subEn: 'Thai, Chinese & Taiwanese' },
  { id: 'INTL', labelId: 'Hollywood & Barat', labelEn: 'Hollywood & Global', subId: 'Blockbuster & serial global', subEn: 'Blockbusters & global TV' },
  { id: 'ALL', labelId: 'Semua Negara', labelEn: 'All Regions', subId: 'Campuran terbaik dunia', subEn: 'Best global mix' },
];

const FORMAT_CHOICES: Array<{
  id: 'movie' | 'tv' | 'both';
  labelId: string;
  labelEn: string;
  descId: string;
  descEn: string;
}> = [
  { id: 'movie', labelId: 'Film Layar Lebar', labelEn: 'Movies', descId: 'Cerita utuh sekali tonton', descEn: 'Complete stories in one sitting' },
  { id: 'tv', labelId: 'Serial & Drama', labelEn: 'Series & Dramas', descId: 'Banyak episode untuk marathon', descEn: 'Binge-worthy episodes' },
  { id: 'both', labelId: 'Keduanya', labelEn: 'Both', descId: 'Film dan serial terbaik sekaligus', descEn: 'Movies and series together' },
];

interface CurateApiResponse {
  status: 'completed' | 'skipped';
  available: boolean;
  skipped: boolean;
  statusMessages: string[];
  summary: string;
  shelves?: Array<{ key: string; title: string }>;
}

const MIN_GENRES = 3;

export function OnboardingPage() {
  const navigate = useNavigate();
  const language = useSettingsStore((s) => s.language);
  const isEn = language === 'en';
  const loadCatalog = useMediaStore((s) => s.loadCatalog);

  const [step, setStep] = useState<Step>('q_genre');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [selectedRegions, setSelectedRegions] = useState<string[]>(['ID', 'KR', 'INTL']);
  const [selectedFormat, setSelectedFormat] = useState<'movie' | 'tv' | 'both'>('both');

  const [activeStatusText, setActiveStatusText] = useState('');

  const toggleGenre = (id: string) => {
    setSelectedGenres((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleRegion = (id: string) => {
    if (id === 'ALL') {
      setSelectedRegions(['ALL']);
      return;
    }
    setSelectedRegions((prev) => {
      const clean = prev.filter((x) => x !== 'ALL');
      if (clean.includes(id)) {
        const next = clean.filter((x) => x !== id);
        return next.length > 0 ? next : ['ALL'];
      }
      return [...clean, id];
    });
  };

  const handleSkip = async () => {
    try {
      await apiPost('/movies/me/personalization/skip', {});
    } catch {
      // Abaikan
    }
    navigate('/', { replace: true });
  };

  const handleFinish = async () => {
    const picked = GENRE_CHOICES.filter((g) => selectedGenres.includes(g.id));
    const regionsPayload = selectedRegions.includes('ALL')
      ? ['ID', 'KR', 'INTL']
      : selectedRegions.map((r) => (r === 'ASIA' ? 'TH' : r));

    setStep('processing');
    setActiveStatusText(
      isEn
        ? 'Finding trending titles that match your taste...'
        : 'Menyesuaikan rekomendasi sesuai seleramu...',
    );

    try {
      const { data } = await apiPost<CurateApiResponse>(
        '/movies/me/personalization/curate',
        {
          selectedGenres: picked.map((p) => ({
            id: p.id,
            label: isEn ? p.labelEn : p.labelId,
            mediaType: p.mediaType,
            genreIds: p.genreIds,
            originCountry: p.originCountry,
          })),
          regions: regionsPayload,
          format: selectedFormat,
          lang: language,
        },
        { timeoutMs: 35_000 },
      );

      if (data.skipped || !data.available) {
        await loadCatalog().catch(() => {});
        navigate('/', { replace: true });
        return;
      }

      const lines =
        data.statusMessages?.length > 0
          ? data.statusMessages
          : [
              isEn ? 'Selecting popular Indonesian & Korean hits...' : 'Menyeleksi tayangan populer Indonesia & Korea...',
              isEn ? 'Arranging your personalized home screen...' : 'Menyusun beranda khusus untukmu...',
            ];

      const catalogPromise = loadCatalog().catch(() => {});
      for (const line of lines.slice(0, 3)) {
        setActiveStatusText(line);
        await new Promise((r) => setTimeout(r, 850));
      }

      await catalogPromise;
      setActiveStatusText(
        data.summary || (isEn ? 'Everything is ready.' : 'Beranda pilihanmu siap.'),
      );
      setStep('done');
      setTimeout(() => navigate('/', { replace: true }), 650);
    } catch {
      void apiPost('/movies/me/personalization/skip', {}).catch(() => {});
      await loadCatalog().catch(() => {});
      navigate('/', { replace: true });
    }
  };

  const stepNumber = step === 'q_genre' ? 1 : step === 'q_region' ? 2 : 3;
  const remaining = Math.max(0, MIN_GENRES - selectedGenres.length);

  // Layar loading sinematik bergaya Netflix (tanpa kotak SaaS, tanpa ikon kompas)
  if (step === 'processing' || step === 'done') {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-black text-white">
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
            <BrandFMark size={48} />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {step === 'done'
                ? isEn
                  ? 'Ready to watch'
                  : 'Siap untuk ditonton'
                : isEn
                  ? 'Personalizing your experience'
                  : 'Menyiapkan beranda untukmu'}
            </h1>
            <p className="min-h-[24px] max-w-md text-sm text-zinc-400 transition-opacity duration-300">
              {activeStatusText}
            </p>
          </div>
        </div>

        {/* Skeleton barisan kartu Netflix lembut di bagian bawah */}
        <div className="pointer-events-none absolute inset-x-0 bottom-10 flex flex-col gap-3.5 px-8 opacity-40">
          <div className="flex justify-center gap-3 overflow-hidden">
            {Array.from({ length: 7 }).map((_, i) => (
              <div
                key={`r1-${i}`}
                className="h-24 w-44 shrink-0 animate-pulse rounded-md bg-zinc-900"
                style={{ animationDelay: `${i * 120}ms` }}
              />
            ))}
          </div>
          <div className="flex justify-center gap-3 overflow-hidden">
            {Array.from({ length: 7 }).map((_, i) => (
              <div
                key={`r2-${i}`}
                className="h-24 w-44 shrink-0 animate-pulse rounded-md bg-zinc-900/70"
                style={{ animationDelay: `${i * 160}ms` }}
              />
            ))}
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/70" />
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-screen flex-col text-white"
      style={{
        background:
          'linear-gradient(180deg, #3a080c 0%, #160405 28%, #070708 64%, #000000 100%)',
      }}
    >
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-6 sm:px-10">
          <div className="flex items-center gap-2.5">
            <BrandFMark size={28} />
            <span className="text-2xl font-black tracking-tight text-[#E50914] uppercase">
              {APP_INFO.appName}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void handleSkip()}
            className="text-sm font-semibold text-zinc-300 transition hover:text-white cursor-pointer"
          >
            {isEn ? 'Skip' : 'Lewati'}
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-10">
        {/* Progress bar minimal */}
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className={`h-1 rounded-full transition-all duration-300 ${
                  n <= stepNumber ? 'w-12 bg-[#E50914]' : 'w-8 bg-white/20'
                }`}
              />
            ))}
          </div>
          <span className="text-[11px] font-bold tracking-[0.16em] text-zinc-400 uppercase">
            {isEn ? `Step ${stepNumber} of 3` : `Langkah ${stepNumber} dari 3`}
          </span>
        </div>

        {/* STEP 1: Genre (minimal 3, bebas lebih dari 3!) */}
        {step === 'q_genre' ? (
          <div className="space-y-8">
            <div className="space-y-2.5 text-center">
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                {isEn
                  ? 'What do you like to watch?'
                  : 'Kamu suka tontonan seperti apa?'}
              </h1>
              <p className="text-sm text-zinc-300">
                {isEn
                  ? 'Choose at least 3 genres so we can personalize your home feed.'
                  : 'Pilih minimal 3 genre favoritmu — boleh lebih sesuai selera.'}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2.5">
              {GENRE_CHOICES.map((opt) => {
                const active = selectedGenres.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleGenre(opt.id)}
                    className={`inline-flex items-center gap-2 rounded-full border px-5 py-3 text-sm font-semibold transition cursor-pointer ${
                      active
                        ? 'border-[#E50914] bg-[#E50914] text-white shadow-lg shadow-[#E50914]/25'
                        : 'border-white/20 bg-white/[0.05] text-zinc-100 hover:border-white/50 hover:bg-white/[0.1]'
                    }`}
                  >
                    {active ? <Check className="h-4 w-4 stroke-[3]" /> : null}
                    <span>{isEn ? opt.labelEn : opt.labelId}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-6">
              <span className="text-sm text-zinc-300">
                {remaining > 0 ? (
                  isEn ? (
                    <>Pick <strong className="text-white">{remaining} more</strong> to continue</>
                  ) : (
                    <>Pilih <strong className="text-white">{remaining} lagi</strong> untuk lanjut</>
                  )
                ) : (
                  isEn ? (
                    <><strong className="text-white">{selectedGenres.length}</strong> genres selected</>
                  ) : (
                    <><strong className="text-white">{selectedGenres.length}</strong> genre dipilih</>
                  )
                )}
              </span>

              <button
                type="button"
                disabled={selectedGenres.length < MIN_GENRES}
                onClick={() => setStep('q_region')}
                className="inline-flex items-center gap-2 rounded-md bg-[#E50914] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#c80812] disabled:opacity-35 cursor-pointer"
              >
                {isEn ? 'Next' : 'Lanjut'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        {/* STEP 2: Region (tanpa emoji bendera yang rusak!) */}
        {step === 'q_region' ? (
          <div className="space-y-8">
            <div className="space-y-2.5 text-center">
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                {isEn
                  ? 'Which regions do you enjoy most?'
                  : 'Asal tayangan mana yang paling kamu suka?'}
              </h1>
              <p className="text-sm text-zinc-300">
                {isEn
                  ? 'Select as many as you like, or choose all regions.'
                  : 'Pilih satu atau lebih sesuai seleramu.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {REGION_CHOICES.map((r) => {
                const active = selectedRegions.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleRegion(r.id)}
                    className={`flex items-start justify-between rounded-xl border p-4 text-left transition cursor-pointer ${
                      active
                        ? 'border-[#E50914] bg-[#E50914]/15 text-white'
                        : 'border-white/15 bg-white/[0.04] text-zinc-100 hover:border-white/40 hover:bg-white/[0.08]'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold">{isEn ? r.labelEn : r.labelId}</div>
                      <div className="mt-0.5 text-xs text-zinc-400">
                        {isEn ? r.subEn : r.subId}
                      </div>
                    </div>
                    {active ? (
                      <span className="ml-2 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E50914] text-white">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-6">
              <button
                type="button"
                onClick={() => setStep('q_genre')}
                className="inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold text-zinc-300 transition hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                {isEn ? 'Back' : 'Kembali'}
              </button>

              <button
                type="button"
                onClick={() => setStep('q_format')}
                className="inline-flex items-center gap-2 rounded-md bg-[#E50914] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#c80812] cursor-pointer"
              >
                {isEn ? 'Next' : 'Lanjut'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        {/* STEP 3: Format */}
        {step === 'q_format' ? (
          <div className="space-y-8">
            <div className="space-y-2.5 text-center">
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                {isEn ? 'What do you watch most often?' : 'Lebih sering nonton apa?'}
              </h1>
              <p className="text-sm text-zinc-300">
                {isEn
                  ? 'One last step before entering your personalized catalog.'
                  : 'Satu langkah terakhir sebelum masuk ke berandamu.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {FORMAT_CHOICES.map((f) => {
                const active = selectedFormat === f.id;
                const Icon = f.id === 'movie' ? Film : f.id === 'tv' ? Tv : Clapperboard;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFormat(f.id)}
                    className={`flex flex-col items-start gap-3 rounded-xl border p-5 text-left transition cursor-pointer ${
                      active
                        ? 'border-[#E50914] bg-[#E50914]/15 text-white'
                        : 'border-white/15 bg-white/[0.04] text-zinc-100 hover:border-white/40 hover:bg-white/[0.08]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <Icon className={`h-6 w-6 ${active ? 'text-[#E50914]' : 'text-zinc-300'}`} />
                      {active ? (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E50914] text-white">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </span>
                      ) : null}
                    </div>
                    <div>
                      <div className="text-sm font-bold">{isEn ? f.labelEn : f.labelId}</div>
                      <div className="mt-1 text-xs text-zinc-400">
                        {isEn ? f.descEn : f.descId}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-6">
              <button
                type="button"
                onClick={() => setStep('q_region')}
                className="inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold text-zinc-300 transition hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                {isEn ? 'Back' : 'Kembali'}
              </button>

              <button
                type="button"
                onClick={() => void handleFinish()}
                className="inline-flex items-center gap-2 rounded-md bg-[#E50914] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#c80812] cursor-pointer"
              >
                {isEn ? 'Finish & Start Watching' : 'Selesai & Mulai Nonton'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
