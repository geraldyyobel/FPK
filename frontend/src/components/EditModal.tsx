"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/local";
import { STATUS_LABEL } from "@/lib/constants";
import {
  PROV_FIELDS, PROV_STATUSES, REG_FIELDS, REG_STATUSES, applyChanges, diffObj, validateRegency, type Value,
} from "@/lib/master";
import type { Province, Regency } from "@/lib/types";

export type EditTarget = { kind: "kab"; row: Regency; provName: string; anomaly?: string } | { kind: "prov"; row: Province };

const inputCls = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-navy";

export default function EditModal({ target, onClose, onSaved }: { target: EditTarget; onClose: () => void; onSaved: () => void }) {
  const localDb = useMemo(() => createClient(), []);
  const init: Record<string, string> = useMemo(() => {
    const r = target.row as unknown as Record<string, unknown>;
    const fields = target.kind === "kab" ? REG_FIELDS : PROV_FIELDS;
    return Object.fromEntries(fields.map((f) => [f, r[f] === null || r[f] === undefined ? "" : String(r[f])]));
  }, [target]);
  const [f, setF] = useState(init);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  async function save() {
    const next: Record<string, Value> = {};
    for (const [k, v] of Object.entries(f)) {
      const t = v.trim();
      next[k] = k.startsWith("period_") && k.endsWith("_year") ? (t === "" ? null : Number(t)) : t === "" ? null : t;
    }
    if (target.kind === "kab") {
      const errs = validateRegency(next);
      if (errs.length) return setErrors(errs);
    }
    const old = target.row as unknown as Record<string, unknown>;
    const diffs = diffObj(old, next, target.kind === "kab" ? REG_FIELDS : PROV_FIELDS);
    if (diffs.length === 0) return onClose();
    setSaving(true);
    setErrors([]);
    try {
      const id = target.kind === "kab" ? target.row.id : target.row.kode;
      const res = await applyChanges(localDb, [{ kind: target.kind, id, name: target.row.name, diffs }], "UBAH");
      if (res.failed.length) throw new Error(res.failed.join("; "));
      onSaved();
      onClose();
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "Gagal menyimpan."]);
      setSaving(false);
    }
  }

  const label = "block text-xs font-semibold text-slate-700";
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 md:items-center md:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl md:rounded-2xl">
        <div className="mb-3 flex items-start justify-between">
          <div>
            <h2 className="text-base font-extrabold text-navy">Edit Data</h2>
            <p className="text-xs text-slate-500">{target.row.name}{target.kind === "kab" ? ` — ${target.provName}` : ""}</p>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="rounded-lg p-1 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </div>

        {target.kind === "kab" && target.anomaly && (
          <p className="mb-3 flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Perlu dicek: {target.anomaly}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className={`${label} col-span-2`}>Status
            {target.kind === "kab" ? (
              <select className={inputCls} value={f.fpk_status} onChange={(e) => set("fpk_status", e.target.value)}>
                {REG_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            ) : (
              <select className={inputCls} value={f.fpk_status} onChange={(e) => set("fpk_status", e.target.value)}>
                {PROV_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
            )}
          </label>

          {target.kind === "kab" ? (
            <>
              <label className={label}>Tahun Awal
                <input className={inputCls} inputMode="numeric" value={f.period_start_year} onChange={(e) => set("period_start_year", e.target.value)} />
              </label>
              <label className={label}>Tahun Akhir
                <input className={inputCls} inputMode="numeric" value={f.period_end_year} onChange={(e) => set("period_end_year", e.target.value)} />
              </label>
              <label className={label}>Lama Periode
                <input className={inputCls} placeholder="contoh: 4 Tahun" value={f.period_duration} onChange={(e) => set("period_duration", e.target.value)} />
              </label>
              <label className={label}>Nama Ketua
                <input className={inputCls} value={f.chairperson_name} onChange={(e) => set("chairperson_name", e.target.value)} />
              </label>
              <label className={`${label} col-span-2`}>Nomor SK Terakhir
                <input className={inputCls} value={f.last_sk_no} onChange={(e) => set("last_sk_no", e.target.value)} />
              </label>
              <label className={`${label} col-span-2`}>Dokumen Terkait (kode/nama arsip atau tautan resmi)
                <input className={inputCls} placeholder="contoh: ARSIP-FPK-2024-017 atau tautan Drive/OneDrive instansi" value={f.doc_archive_ref} onChange={(e) => set("doc_archive_ref", e.target.value)} />
                <span className="mt-1 block text-[11px] font-normal text-slate-500">
                  Berkas SK tidak diunggah ke aplikasi ini. Cukup tulis kode/nama berkas arsip offline atau tautan resmi.
                </span>
              </label>
            </>
          ) : (
            <>
              <label className={label}>Ketua provinsi<input className={inputCls} value={f.prov_chair} onChange={(e)=>set("prov_chair", e.target.value)} /></label>
              <label className={label}>Nomor Pergub
                <input className={inputCls} value={f.pergub_no} onChange={(e) => set("pergub_no", e.target.value)} />
              </label>
              <label className={label}>Nomor SK Gubernur
                <input className={inputCls} value={f.sk_gub_no} onChange={(e) => set("sk_gub_no", e.target.value)} />
              </label>
              <label className={`${label} col-span-2`}>Keterangan SK dari database lokal<textarea className={inputCls} rows={4} value={f.prov_notes} onChange={(e)=>set("prov_notes",e.target.value)} /></label>
              <label className={`${label} col-span-2`}>Tautan / Kode Arsip SK
                <input className={inputCls} value={f.sk_ref_link} onChange={(e) => set("sk_ref_link", e.target.value)} />
              </label>
            </>
          )}
        </div>

        {errors.length > 0 && (
          <ul className="mt-3 list-disc space-y-0.5 rounded-lg bg-red-50 p-3 pl-6 text-xs text-red-700">
            {errors.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Batal</button>
          <button onClick={save} disabled={saving} className="flex items-center gap-2 rounded-lg bg-navy px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Simpan
          </button>
        </div>
      </div>
    </div>
  );
}
