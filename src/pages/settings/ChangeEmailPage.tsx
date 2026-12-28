import { ArrowLeft, Loader2 } from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';

export function ChangeEmailPage() {
  const navigate = useNavigate();
  const isLight = useSettingsStore((s) => s.theme) === 'light';
  const { user, requestEmailChangeOtp, confirmEmailChangeOtp } = useAuthStore();

  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const res = await requestEmailChangeOtp(newEmail.trim(), currentPassword);
      setChallengeId(res.challengeId);
      setStep('otp');
      setMsg(`Kode OTP telah dikirim ke ${res.emailMasked}.`);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Gagal mengirim OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      await confirmEmailChangeOtp(challengeId, otp.trim());
      setMsg('Email berhasil diperbarui.');
      setTimeout(() => navigate(-1), 1000);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'OTP tidak valid.');
    } finally {
      setLoading(false);
    }
  };

  const inputCls = isLight
    ? 'h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm'
    : 'h-10 w-full rounded-lg border border-white/15 bg-zinc-900 px-3 text-sm text-white';

  return (
    <div
      className={`min-h-screen px-6 pb-20 pt-24 ${
        isLight ? 'bg-[#f4f4f7] text-zinc-950' : 'bg-black text-white'
      }`}
    >
      <div className="mx-auto max-w-md space-y-6">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => navigate(-1)} className="rounded-full p-2 hover:bg-white/10 cursor-pointer">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-xl font-extrabold">Ganti Email</h1>
        </div>

        <div className={`space-y-4 rounded-2xl border p-6 ${isLight ? 'border-zinc-200 bg-white' : 'border-white/10 bg-[#121218]'}`}>
          <p className="text-xs text-zinc-400">Email saat ini: <span className="font-semibold text-white">{user.email}</span></p>
          {err ? <div className="rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300">{err}</div> : null}
          {msg ? <div className="rounded-lg bg-emerald-500/15 px-3 py-2 text-xs text-emerald-300">{msg}</div> : null}

          {step === 'form' ? (
            <form onSubmit={(e) => void handleRequest(e)} className="space-y-4">
              <input
                type="email"
                required
                placeholder="Email baru"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className={inputCls}
              />
              <input
                type="password"
                required
                placeholder="Password saat ini"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={inputCls}
              />
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#E50914] text-sm font-bold text-white cursor-pointer"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Kirim Kode OTP
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleConfirm(e)} className="space-y-4">
              <input
                type="text"
                maxLength={6}
                placeholder="Kode OTP 6 digit"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className={`${inputCls} font-mono text-center tracking-[0.4em]`}
              />
              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#E50914] text-sm font-bold text-white cursor-pointer"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Verifikasi & Simpan
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
