"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { createClient } from "@/lib/local";

interface Log { id: number; scope: string; target_name: string; detail: string; created_at: string }
const SIZE = 30;
const AKSI_CLS: Record<string, string> = {
  UBAH: "bg-blue-100 text-blue-800", IMPOR: "bg-purple-100 text-purple-800",
  RESTORE: "bg-amber-100 text-amber-800", BACKUP: "bg-slate-200 text-slate-700",
};

export default function RiwayatPage() {
  const localDb = useMemo(() => createClient(), []);
  const [logs, setLogs] = useState<Log[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [scope, setScope] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result=await localDb("logs",{scope,q,page});
      setError("");setLogs(result.logs);setTotal(result.total);
    } catch(e){setError(e instanceof Error?e.message:"Gagal memuat riwayat");}
    setLoading(false);
  }, [localDb, page, scope, q]);

  useEffect(() => { load(); }, [load]);

  const pages = Math.max(1, Math.ceil(total / SIZE));
  const sel = "rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs";
  const btn = "flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-50";

  return (
    <>
      <div className="soft-card flex flex-wrap items-center gap-2 p-3">
        <h2 className="mr-2 text-sm font-bold text-navy">Riwayat Perubahan</h2>
        <select className={sel} value={scope} onChange={(e) => { setScope(e.target.value); setPage(0); }}>
          <option value="">Semua Jenis</option>
          {["Kab/Kota", "Provinsi", "Impor", "Restore", "Backup"].map((s) => <option key={s}>{s}</option>)}
        </select>
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Cari wilayah…" className={`${sel} min-w-[160px]`} />
        {loading && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
      </div>

      {error && <div className="soft-card p-4 text-sm text-red-700">Gagal memuat riwayat: {error}</div>}

      <div className="soft-card overflow-x-auto">
        <table className="w-full min-w-[640px] text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-[11px] uppercase text-slate-500">
            <tr><th className="px-3 py-2">Waktu</th><th className="px-3 py-2">Wilayah</th><th className="px-3 py-2">Aksi</th><th className="px-3 py-2">Perubahan (lama → baru)</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => {
              const i = l.detail.indexOf(" | ");
              const aksi = i > 0 ? l.detail.slice(0, i) : l.scope.toUpperCase();
              const rest = i > 0 ? l.detail.slice(i + 3) : l.detail;
              return (
                <tr key={l.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">
                    {new Date(l.created_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })}
                  </td>
                  <td className="px-3 py-2"><p className="font-semibold">{l.target_name}</p><p className="text-[11px] text-slate-400">{l.scope}</p></td>
                  <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${AKSI_CLS[aksi] ?? "bg-slate-100"}`}>{aksi}</span></td>
                  <td className="px-3 py-2">{rest.split("; ").map((d, k) => <p key={k}>{d}</p>)}</td>
                </tr>
              );
            })}
            {!loading && logs.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-slate-500">Belum ada riwayat.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>{total} catatan · halaman {page + 1} dari {pages}</span>
        <div className="flex gap-1">
          <button className={btn} disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft className="h-3.5 w-3.5" /> Sebelumnya</button>
          <button className={btn} disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Berikutnya <ChevronRight className="h-3.5 w-3.5" /></button>
        </div>
      </div>
    </>
  );
}
