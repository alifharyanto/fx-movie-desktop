import { ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { APP_INFO } from '@/lib/information';
import { useAuthStore } from '@/store/authStore';

export function LoginPage() {
  const navigate = useNavigate();
  const requestLoginOtp = useAuthStore((s) => s.requestLoginOtp);
  const verifyLoginOtp = useAuthStore((s) => s.verifyLoginOtp);

  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [emailMasked, setEmailMasked] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [helpOpen, setHelpOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    setInfo(null);
    if (!email.trim() || !password) {
      setError('Masukkan email dan password kamu.');
      return;
    }
    setLoading(true);
    try {
      const res = await requestLoginOtp(email.trim(), password);
      setChallengeId(res.challengeId);
      setEmailMasked(res.emailMasked || email.trim());
      setOtpDigits(['', '', '', '', '', '']);
      setStep('otp');
      setInfo('Kode verifikasi baru telah dikirim ke email.');
      setTimeout(() => otpRefs.current[0]?.focus(), 80);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email atau password salah.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6 && index + i < 6; i++) {
        next[index + i] = digits[i] ?? '';
      }
      setOtpDigits(next);
      const focusIdx = Math.min(5, index + digits.length);
      otpRefs.current[focusIdx]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[index] = digits.slice(-1);
    setOtpDigits(next);
    if (digits && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const otpValue = otpDigits.join('');

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (otpValue.length !== 6) {
      setError('Masukkan 6 digit kode OTP.');
      return;
    }
    setLoading(true);
    try {
      await verifyLoginOtp(challengeId, otpValue);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kode OTP tidak valid.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="flex min-h-screen flex-col text-white"
      style={{
        background:
          'linear-gradient(180deg, #4b0b0f 0%, #2b0609 28%, #0d0304 62%, #000000 100%)',
      }}
    >
      {/* Netflix-style minimal top header */}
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

      {/* Borderless centered column */}
      <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center px-6 py-12">
        {step === 'credentials' ? (
          <form onSubmit={(e) => void handleRequestOtp(e)} className="space-y-5">
            <div className="space-y-2">
              <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-[34px]">
                Masukkan infomu untuk masuk
              </h1>
              <p className="text-sm text-zinc-300">
                Atau,{' '}
                <Link to="/register" className="text-white underline hover:text-zinc-200">
                  mulai dengan akun baru.
                </Link>
              </p>
            </div>

            {error ? (
              <div className="rounded-md border border-red-500/40 bg-red-950/60 px-3.5 py-2.5 text-xs text-red-200">
                {error}
              </div>
            ) : null}

            <div className="space-y-3 pt-1">
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Email"
                className="h-13 w-full rounded-md border border-white/30 bg-[#1e1a1c]/80 px-4 text-sm text-white placeholder:text-zinc-400 focus:border-white focus:outline-none"
              />

              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Kata sandi"
                className="h-13 w-full rounded-md border border-white/30 bg-[#1e1a1c]/80 px-4 text-sm text-white placeholder:text-zinc-400 focus:border-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-[#E50914] text-sm font-bold text-white transition hover:bg-[#c80812] disabled:opacity-60 cursor-pointer"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Lanjutkan
            </button>

            {/* Expandable "Dapatkan Bantuan" ala Netflix */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setHelpOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-200 hover:text-white cursor-pointer"
              >
                <span>Dapatkan Bantuan</span>
                {helpOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {helpOpen ? (
                <div className="mt-3 flex flex-col gap-2 text-xs text-zinc-300">
                  <Link to="/register" className="underline hover:text-white">
                    Belum punya akun? Daftar akun baru
                  </Link>
                  <p className="text-zinc-400">
                    Butuh bantuan? Hubungi {APP_INFO.contactEmail}
                  </p>
                </div>
              ) : null}
            </div>
          </form>
        ) : (
          <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-5">
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-[34px]">
              Masukkan kode yang kami kirimkan ke email
            </h1>

            {/* Email display strip + Ubah link */}
            <div className="flex items-center justify-between rounded-md bg-white/10 px-4 py-3 text-sm">
              <span className="truncate font-medium text-zinc-100">
                {emailMasked || email}
              </span>
              <button
                type="button"
                onClick={() => {
                  setStep('credentials');
                  setOtpDigits(['', '', '', '', '', '']);
                  setError(null);
                  setInfo(null);
                }}
                className="ml-3 shrink-0 text-xs font-semibold text-zinc-200 underline hover:text-white cursor-pointer"
              >
                Ubah
              </button>
            </div>

            {error ? (
              <div className="rounded-md border border-red-500/40 bg-red-950/60 px-3.5 py-2.5 text-xs text-red-200">
                {error}
              </div>
            ) : null}

            {info ? (
              <p className="text-xs text-emerald-300">{info}</p>
            ) : null}

            {/* 6 crisp individual OTP digit boxes */}
            <div className="flex justify-between gap-2.5 pt-1">
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    otpRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  className="h-14 w-12 flex-1 rounded-md border border-white/30 bg-[#1e1a1c]/85 text-center font-mono text-2xl font-bold text-white focus:border-white focus:outline-none sm:h-16"
                />
              ))}
            </div>

            <div className="space-y-1 text-xs text-zinc-400">
              <p>Kode ini akan kedaluwarsa dalam 10 menit.</p>
              <p>
                Tidak menerima kode?{' '}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleRequestOtp()}
                  className="font-semibold text-white underline hover:text-zinc-200 cursor-pointer"
                >
                  Kirim ulang kode.
                </button>
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || otpValue.length !== 6}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-[#E50914] text-sm font-bold text-white transition hover:bg-[#c80812] disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Verifikasi & Masuk
            </button>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setHelpOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-200 hover:text-white cursor-pointer"
              >
                <span>Dapatkan Bantuan</span>
                {helpOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {helpOpen ? (
                <p className="mt-2 text-xs text-zinc-400">
                  Periksa folder Spam/Promosi email kamu jika kode belum terlihat.
                </p>
              ) : null}
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
