"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { useData } from "@/components/DataProvider";
import EditModal, { type EditTarget } from "@/components/EditModal";
import { detectAnomalies } from "@/lib/stats";

/** Tombol cepat (+): cari provinsi / kab-kota lalu langsung buka formulir edit. */
export default function QuickEdit({ onClose }: { onClose: () => void }) {
  const { provinces, regencies, reload } = useData();
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<EditTarget | null>(null);
  const provName = useMemo(() => new Map(provinces.map((p) => [p.kode, p.name])), [provinces]);
  const anomalies = useMemo(() => new Map(detectAnomalies(regencies).map((a) => [a.regency.id, a.alasan])), [regencies]);

  const t = q.trim().toLowerCase();
  const provs = t.length >= 2 ? provinces.filter((p) => p.name.toLowerCase().includes(t)).slice(0, 5) : [];
  const kabs = t.length >= 2 ? regencies.filter((r) => r.name.toLowerCase().includes(t)).slice(0, 10) : [];

  if (edit) return <EditModal target={edit} onClose={onClose} onSaved={() => reload()} />;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 md:items-center md:p-4">
      <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl md:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-navy">Ubah Data Cepat</h2>
          <button onClick={onClose} aria-label="Tutup" className="rounded-lg p-1 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ketik nama provinsi atau kab/kota…"
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm" />
        </div>
        <ul className="mt-2 divide-y divide-slate-100">
          {provs.map((p) => (
            <li key={p.kode}><button className="flex w-full justify-between py-2 text-left text-sm hover:bg-slate-50" onClick={() => setEdit({ kind: "prov", row: p })}>
              <span className="font-semibold">{p.name}</span><span className="text-xs text-slate-400">Provinsi</span></button></li>
          ))}
          {kabs.map((r) => (
            <li key={r.id}><button className="flex w-full justify-between py-2 text-left text-sm hover:bg-slate-50"
              onClick={() => setEdit({ kind: "kab", row: r, provName: provName.get(r.province_kode) ?? "", anomaly: anomalies.get(r.id) })}>
              <span className="font-semibold">{r.name}</span><span className="text-xs text-slate-400">{provName.get(r.province_kode)}</span></button></li>
          ))}
          {t.length >= 2 && provs.length + kabs.length === 0 && <li className="py-3 text-center text-xs text-slate-500">Tidak ditemukan.</li>}
        </ul>
        {t.length < 2 && <p className="mt-3 text-xs text-slate-500">Jumlah Kab/Kota tetap 514 sesuai data resmi, sehingga tombol ini dipakai untuk memperbarui data yang ada.</p>}
      </div>
    </div>
  );
}
