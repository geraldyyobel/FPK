"use client";

import { useMemo, useState } from "react";
import { Loader2, X } from "lucide-react";
import { createClient } from "@/lib/local";
import { applyChanges, diffText, type Aksi, type ChangeSet } from "@/lib/master";

export default function ChangePreview({
  title, aksi, cs, onClose, onDone,
}: { title: string; aksi: Aksi; cs: ChangeSet; onClose: () => void; onDone: (msg: string) => void }) {
  const localDb = useMemo(() => createClient(), []);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      const res = await applyChanges(localDb, cs.changes, aksi, (d) => setProgress(d));
      onDone(`${res.ok} data diperbarui${res.failed.length ? `, ${res.failed.length} gagal (${res.failed[0]})` : ""}.`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menerapkan perubahan.");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 md:items-center md:p-4">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-t-2xl bg-white shadow-xl md:rounded-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 p-4">
          <div>
            <h2 className="text-base font-extrabold text-navy">{title}</h2>
            <p className="mt-1 text-xs text-slate-600">
              <b className="text-green-700">{cs.changes.length}</b> akan diubah · {cs.unchanged} tidak berubah ·{" "}
              <b className="text-amber-700">{cs.skipped.length}</b> dilewati
            </p>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="rounded-lg p-1 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <section>
            <h3 className="mb-1 text-xs font-bold uppercase text-slate-500">Perubahan (lama → baru)</h3>
            {cs.changes.length === 0 && <p className="text-sm text-slate-500">Tidak ada perubahan yang akan diterapkan.</p>}
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {cs.changes.slice(0, 300).map((c) => (
                <li key={`${c.kind}-${c.id}`} className="px-3 py-2 text-xs">
                  <p className="font-semibold">{c.name}</p>
                  {c.diffs.map((d) => <p key={d.field} className="text-slate-600">{diffText(d)}</p>)}
                </li>
              ))}
            </ul>
            {cs.changes.length > 300 && <p className="mt-1 text-[11px] text-slate-500">Menampilkan 300 pertama; seluruh {cs.changes.length} perubahan tetap diterapkan.</p>}
          </section>

          {cs.skipped.length > 0 && (
            <section>
              <h3 className="mb-1 text-xs font-bold uppercase text-amber-700">Dilewati (tidak diterapkan)</h3>
              <ul className="divide-y divide-amber-100 rounded-lg border border-amber-200 bg-amber-50">
                {cs.skipped.slice(0, 200).map((s, i) => (
                  <li key={i} className="px-3 py-1.5 text-xs"><b>{s.label}</b> — {s.reason}</li>
                ))}
              </ul>
            </section>
          )}
          {error && <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-200 p-4">
          <span className="text-xs text-slate-500">{busy ? `Menyimpan ${progress}/${cs.changes.length}…` : "Periksa dahulu sebelum dikonfirmasi."}</span>
          <div className="flex gap-2">
            <button onClick={onClose} disabled={busy} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Batal</button>
            <button onClick={confirm} disabled={busy || cs.changes.length === 0}
              className="flex items-center gap-2 rounded-lg bg-navy px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Konfirmasi &amp; Terapkan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
