"use client";

import { useEffect, useState } from "react";

import { Landmark, Loader2 } from "lucide-react";
import { createClient } from "@/lib/local";

export default function LoginPage() {
  const [setup,setSetup]=useState<boolean|null>(null);
  useEffect(()=>{createClient()("status").then(r=>setSetup(r.setup)).catch(()=>setError("Server lokal belum siap. Muat ulang halaman."));},[]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await createClient()(setup?"setup":"login",{email,password});
      window.location.replace("/");
    } catch(err) {
      setError(err instanceof Error?err.message:"Gagal masuk.");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-50 p-4">
      <form onSubmit={onSubmit} className="soft-card w-full max-w-sm space-y-4 p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-navy text-white">
            <Landmark className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-extrabold leading-tight text-slate-900">
              Database FPK Nasional
            </h1>
            <p className="text-[11px] text-slate-500">Akses terbatas — khusus administrator</p>
          </div>
        </div>

        <label className="block text-xs font-semibold text-slate-700">
          Email admin
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-navy"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Kata Sandi
          <input
            type="password"
            required
            minLength={12} maxLength={256} autoComplete={setup?"new-password":"current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-navy"
          />
        </label>

        {setup && <p className="text-xs text-slate-600">Gunakan minimal 12 karakter. Simpan kata sandi ini. Tidak ada verifikasi atau pemulihan lewat email.</p>}
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

        <button
          type="submit"
          disabled={loading || setup===null}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-navy py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {setup?"Buat akun admin":"Masuk"}
        </button>
      </form>
    </main>
  );
}
