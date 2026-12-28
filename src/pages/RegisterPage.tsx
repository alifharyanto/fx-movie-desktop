import { ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { APP_INFO } from '@/lib/information';
import { useAuthStore } from '@/store/authStore';

export function RegisterPage() {
  const navigate = useNavigate();
  const requestRegisterOtp = useAuthStore((s) => s.requestRegisterOtp);
  const verifyRegisterOtp = useAuthStore((s) => s.verifyRegisterOtp);

  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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
    if (fullName.trim().length < 2) {
      setError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!email.trim()) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 8) {
      setError('Kata sandi minimal 8 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setLoading(true);
    try {
      const res = await requestRegisterOtp(fullName.trim(), email.trim(), password);
      setChallengeId(res.challengeId);
      setEmailMasked(res.emailMasked || email.trim());
      setOtpDigits(['', '', '', '', '', '']);
      setStep('otp');
      setInfo('Kode verifikasi 6 digit telah dikirim ke email kamu.');
      setTimeout(() => otpRefs.current[0]?.focus(), 80);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim kode OTP.');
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
      await verifyRegisterOtp(challengeId, otpValue);
      navigate('/onboarding', { replace: true });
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
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-6 sm:px-10">
          <div className="flex items-center gap-2.5">
            <BrandFMark size={28} />
            <span className="text-2xl font-black tracking-tight text-[#E50914] uppercase">
              {APP_INFO.appName}
            </span>
          </div>

          <Link
            to="/login"
            className="rounded-md bg-[#E50914] px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#c80812]"
          >
            Masuk
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center px-6 py-12">
        {step === 'form' ? (
          <form onSubmit={(e) => void handleRequestOtp(e)} className="space-y-5">
            <div className="space-y-2">
              <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-[34px]">
                Buat akun barumu
              </h1>
              <p className="text-sm text-zinc-300">
                Sudah punya akun?{' '}
                <Link to="/login" className="text-white underline hover:text-zinc-200">
                  Masuk di sini.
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
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama lengkap"
                className="h-13 w-full rounded-md border border-white/30 bg-[#1e1a1c]/80 px-4 text-sm text-white placeholder:text-zinc-400 focus:border-white focus:outline-none"
              />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className="h-13 w-full rounded-md border border-white/30 bg-[#1e1a1c]/80 px-4 text-sm text-white placeholder:text-zinc-400 focus:border-white focus:outline-none"
              />
              <input
                type="password"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kata sandi (min. 8 karakter)"
                className="h-13 w-full rounded-md border border-white/30 bg-[#1e1a1c]/80 px-4 text-sm text-white placeholder:text-zinc-400 focus:border-white focus:outline-none"
              />
              <input
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi"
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
                <p className="mt-2 text-xs text-zinc-400">
                  Kami akan mengirimkan kode OTP 6 digit ke emailmu untuk memastikan akun aktif dan aman.
                </p>
              ) : null}
            </div>
          </form>
        ) : (
          <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-5">
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-[34px]">
              Masukkan kode verifikasi yang kami kirimkan
            </h1>

            <div className="flex items-center justify-between rounded-md bg-white/10 px-4 py-3 text-sm">
              <span className="truncate font-medium text-zinc-100">
                {emailMasked || email}
              </span>
              <button
                type="button"
                onClick={() => {
                  setStep('form');
                  setOtpDigits(['', '', '', '', '', '']);
                  setError(null);
                  setInfo(null);
                }}
                className="ml-3 shrink-0 text-xs font-semibold text-zinc-200 underline hover:text-white cursor-pointer"
              >
                Ubah
              </button>
            </div>

            {info ? (
              <div className="rounded-md border border-emerald-500/35 bg-emerald-950/50 px-3.5 py-2.5 text-xs text-emerald-200">
                {info}
              </div>
            ) : null}

            {error ? (
              <div className="rounded-md border border-red-500/40 bg-red-950/60 px-3.5 py-2.5 text-xs text-red-200">
                {error}
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2.5 pt-1">
              {otpDigits.map((digit, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    otpRefs.current[i] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={digit}
                  onChange={(e) => handleOtpChange(i, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(i, e)}
                  className="h-14 w-full rounded-md border border-white/30 bg-[#1e1a1c]/85 text-center text-2xl font-bold text-white focus:border-white focus:outline-none"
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
                  className="font-semibold text-white underline hover:text-zinc-200 disabled:opacity-50 cursor-pointer"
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
              Verifikasi &amp; Buat Akun
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
