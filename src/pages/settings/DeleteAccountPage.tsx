import { ArrowLeft, Loader2, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';

export function DeleteAccountPage() {
  const navigate = useNavigate();
  const isLight = useSettingsStore((s) => s.theme) === 'light';
  const deleteAccount = useAuthStore((s) => s.deleteAccount);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (confirm.trim().toUpperCase() !== 'HAPUS') {
      return setErr('Ketik HAPUS untuk konfirmasi penghapusan akun.');
    }
    setLoading(true);
    try {
      await deleteAccount({ password, confirm: confirm.trim() });
      navigate('/login', { replace: true });
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Gagal menghapus akun.');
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
          <h1 className="text-xl font-extrabold text-red-500">Hapus Akun & Data</h1>
        </div>

        <form
          onSubmit={(e) => void handleDelete(e)}
          className={`space-y-4 rounded-2xl border p-6 ${
            isLight ? 'border-red-200 bg-white' : 'border-red-500/30 bg-[#121218]'
          }`}
        >
          <p className="text-sm leading-relaxed text-zinc-400">
            Menghapus akun akan menghapus permanen profil, riwayat sesi, dan seluruh data terkait di server.
          </p>
          {err ? <div className="rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300">{err}</div> : null}

          <input
            type="password"
            placeholder="Password akun kamu"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
          />
          <input
            type="text"
            placeholder="Ketik HAPUS untuk konfirmasi"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={inputCls}
          />
          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-red-600 text-sm font-bold text-white hover:bg-red-700 cursor-pointer"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            Hapus Akun Permanen
          </button>
        </form>
      </div>
    </div>
  );
}
