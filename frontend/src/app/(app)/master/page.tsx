"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle, ChevronLeft, ChevronRight, Download, FileJson, Loader2, Pencil, Search, Upload,
} from "lucide-react";
import { useData } from "@/components/DataProvider";
import EditModal, { type EditTarget } from "@/components/EditModal";
import ChangePreview from "@/components/ChangePreview";
import { createClient } from "@/lib/local";
import { REGENCY_STATUS_TO_STATUS, STATUS_COLOR, STATUS_LABEL } from "@/lib/constants";
import { toCsv } from "@/lib/csv";
import { downloadText, todayStamp } from "@/lib/download";
import { readTable } from "@/lib/sheet";
import { buildImportChangeSet, buildRestoreChangeSet, makeBackup, writeLog, type Aksi, type ChangeSet } from "@/lib/master";
import { detectAnomalies } from "@/lib/stats";
import type { Status } from "@/lib/types";

const PAGE = 25;

function Chip({ s }: { s: Status }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-50 px-2 py-0.5 text-[11px] font-semibold">
      <span className="h-2 w-2 rounded-full" style={{ background: STATUS_COLOR[s] }} />
      {s === "SUDAH" ? "Sudah" : s === "PERNAH" ? "Pernah" : "Belum"}
    </span>
  );
}

export default function MasterPage() {
  const { provinces, regencies, loading, error, reload } = useData();
  const localDb = useMemo(() => createClient(), []);
  const [tab, setTab] = useState<"kab" | "prov">("kab");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [provKode, setProvKode] = useState("");
  const [page, setPage] = useState(0);
  const [edit, setEdit] = useState<EditTarget | null>(null);
  const [preview, setPreview] = useState<{ title: string; aksi: Aksi; cs: ChangeSet } | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLInputElement>(null);

  const provName = useMemo(() => new Map(provinces.map((p) => [p.kode, p.name])), [provinces]);
  const anomalyMap = useMemo(() => new Map(detectAnomalies(regencies).map((a) => [a.regency.id, a.alasan])), [regencies]);

  const kabRows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return regencies.filter((r) =>
      (!t || r.name.toLowerCase().includes(t) || (r.chairperson_name ?? "").toLowerCase().includes(t) || (r.last_sk_no ?? "").toLowerCase().includes(t)) &&
      (!provKode || r.province_kode === provKode) &&
      (!status || REGENCY_STATUS_TO_STATUS[r.fpk_status] === status)
    );
  }, [regencies, q, provKode, status]);

  const provRows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return provinces.filter((p) => (!t || p.name.toLowerCase().includes(t)) && (!status || p.fpk_status === status));
  }, [provinces, q, status]);

  const rows = tab === "kab" ? kabRows : provRows;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const cur = Math.min(page, pages - 1);

  const flash = (type: "ok" | "err", text: string) => { setNotice({ type, text }); setTimeout(() => setNotice(null), 6000); };

  function exportCsv() {
    if (tab === "kab") {
      const data = [["Kode Provinsi", "Provinsi", "Kabupaten/Kota", "Status", "Lama Periode", "Tahun Awal", "Tahun Akhir", "No. SK Terakhir", "Nama Ketua", "Dokumen Terkait"],
        ...kabRows.map((r) => [r.province_kode, provName.get(r.province_kode), r.name, r.fpk_status, r.period_duration, r.period_start_year, r.period_end_year, r.last_sk_no, r.chairperson_name, r.doc_archive_ref])];
      downloadText(`fpk-kabkota-${todayStamp()}.csv`, toCsv(data), "text/csv");
    } else {
      const data = [["Kode", "Provinsi", "Pulau", "Status", "No. Pergub", "No. SK Gubernur", "Tautan/Kode SK"],
        ...provRows.map((p) => [p.kode, p.name, p.island_group, p.fpk_status, p.pergub_no, p.sk_gub_no, p.sk_ref_link])];
      downloadText(`fpk-provinsi-${todayStamp()}.csv`, toCsv(data), "text/csv");
    }
  }

  async function backup() {
    downloadText(`backup-fpk-${todayStamp()}.json`, JSON.stringify(makeBackup(provinces, regencies), null, 2), "application/json");
    try { await writeLog(localDb, [{ scope: "Backup", target_name: "Seluruh data", detail: `BACKUP | ${provinces.length} provinsi, ${regencies.length} kab/kota diunduh` }]); } catch { /* riwayat backup bersifat pelengkap */ }
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const table = await readTable(file);
      setPreview({ title: `Pratinjau Impor — ${file.name}`, aksi: "IMPOR", cs: buildImportChangeSet(table, provinces, regencies) });
    } catch (e) { flash("err", e instanceof Error ? e.message : "File tidak dapat dibaca."); }
    setBusy(false);
    if (importRef.current) importRef.current.value = "";
  }

  async function onRestore(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const cs = buildRestoreChangeSet(JSON.parse(await file.text()), provinces, regencies);
      setPreview({ title: `Pratinjau Restore — ${file.name}`, aksi: "RESTORE", cs });
    } catch (e) { flash("err", e instanceof Error ? e.message : "File backup tidak valid."); }
    setBusy(false);
    if (restoreRef.current) restoreRef.current.value = "";
  }

  if (loading) return <div className="flex justify-center gap-2 py-24 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Memuat data…</div>;
  if (error) return <div className="soft-card p-4 text-sm text-red-700">Gagal memuat data: {error}</div>;

  const sel = "rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs";
  const btn = "flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50";
  const th = "whitespace-nowrap px-3 py-2 text-left text-[11px] font-bold uppercase text-slate-500";
  const td = "px-3 py-2 align-top text-xs";

  return (
    <>
      {notice && (
        <div className={`rounded-lg p-3 text-sm ${notice.type === "ok" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>{notice.text}</div>
      )}

      <div className="soft-card space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
            {([["kab", `Kab/Kota (${regencies.length})`], ["prov", `Provinsi (${provinces.length})`]] as const).map(([k, l]) => (
              <button key={k} onClick={() => { setTab(k); setPage(0); }} className={`rounded-md px-3 py-1.5 ${tab === k ? "bg-white shadow-sm" : "text-slate-500"}`}>{l}</button>
            ))}
          </div>
          <div className="relative min-w-[180px] flex-1">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Cari nama, ketua, atau nomor SK…"
              className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-2 text-xs" />
          </div>
          {tab === "kab" && (
            <select className={sel} value={provKode} onChange={(e) => { setProvKode(e.target.value); setPage(0); }}>
              <option value="">Semua Provinsi</option>
              {provinces.map((p) => <option key={p.kode} value={p.kode}>{p.name}</option>)}
            </select>
          )}
          <select className={sel} value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
            <option value="">Semua Status</option>
            {(["SUDAH", "PERNAH", "BELUM"] as const).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={btn} disabled={busy || tab !== "kab"} onClick={() => importRef.current?.click()} title={tab !== "kab" ? "Impor tersedia pada tab Kab/Kota" : ""}>
            <Upload className="h-3.5 w-3.5" /> Impor Excel/CSV
          </button>
          <button className={btn} onClick={exportCsv}><Download className="h-3.5 w-3.5" /> Ekspor CSV</button>
          <button className={btn} onClick={backup}><FileJson className="h-3.5 w-3.5" /> Backup JSON</button>
          <button className={btn} disabled={busy} onClick={() => restoreRef.current?.click()}><Upload className="h-3.5 w-3.5" /> Restore JSON</button>
          <input ref={importRef} type="file" accept=".xlsx,.csv" className="hidden" onChange={(e) => onImport(e.target.files?.[0])} />
          <input ref={restoreRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => onRestore(e.target.files?.[0])} />
        </div>
      </div>

      <div className="soft-card overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead className="border-b border-slate-200 bg-slate-50">
            {tab === "kab" ? (
              <tr><th className={th}>Kab/Kota</th><th className={th}>Provinsi</th><th className={th}>Status</th><th className={th}>Periode</th><th className={th}>No. SK</th><th className={th}>Ketua</th><th className={th}>Dokumen</th><th className={th} /></tr>
            ) : (
              <tr><th className={th}>Kode</th><th className={th}>Provinsi</th><th className={th}>Pulau</th><th className={th}>Status</th><th className={th}>No. Pergub</th><th className={th}>No. SK Gubernur</th><th className={th} /></tr>
            )}
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tab === "kab"
              ? kabRows.slice(cur * PAGE, cur * PAGE + PAGE).map((r) => {
                  const an = anomalyMap.get(r.id);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className={`${td} font-semibold`}>{r.name} {an && <AlertTriangle className="ml-1 inline h-3.5 w-3.5 text-amber-600" aria-label={an} />}</td>
                      <td className={td}>{provName.get(r.province_kode)}</td>
                      <td className={td}><Chip s={REGENCY_STATUS_TO_STATUS[r.fpk_status]} /></td>
                      <td className={td}>{r.period_start_year ?? "—"}–{r.period_end_year ?? "—"}<br /><span className="text-slate-400">{r.period_duration}</span></td>
                      <td className={`${td} max-w-[160px] truncate`}>{r.last_sk_no ?? "—"}</td>
                      <td className={td}>{r.chairperson_name ?? "—"}</td>
                      <td className={`${td} max-w-[140px] truncate`}>{r.doc_archive_ref || "—"}</td>
                      <td className={td}>
                        <button aria-label={`Edit ${r.name}`} className="rounded-lg p-1.5 hover:bg-blue-50" onClick={() => setEdit({ kind: "kab", row: r, provName: provName.get(r.province_kode) ?? "", anomaly: an })}>
                          <Pencil className="h-3.5 w-3.5 text-blue-700" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              : provRows.slice(cur * PAGE, cur * PAGE + PAGE).map((p) => (
                  <tr key={p.kode} className="hover:bg-slate-50">
                    <td className={td}>{p.kode}</td>
                    <td className={`${td} font-semibold`}>{p.name}</td>
                    <td className={td}>{p.island_group}</td>
                    <td className={td}><Chip s={p.fpk_status} /></td>
                    <td className={td}>{p.pergub_no || "—"}</td>
                    <td className={td}>{p.sk_gub_no || "—"}</td>
                    <td className={td}>
                      <button aria-label={`Edit ${p.name}`} className="rounded-lg p-1.5 hover:bg-blue-50" onClick={() => setEdit({ kind: "prov", row: p })}>
                        <Pencil className="h-3.5 w-3.5 text-blue-700" />
                      </button>
                    </td>
                  </tr>
                ))}
            {rows.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-sm text-slate-500">Tidak ada data yang cocok.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>{rows.length} data · halaman {cur + 1} dari {pages}</span>
        <div className="flex gap-1">
          <button className={btn} disabled={cur === 0} onClick={() => setPage(cur - 1)}><ChevronLeft className="h-3.5 w-3.5" /> Sebelumnya</button>
          <button className={btn} disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>Berikutnya <ChevronRight className="h-3.5 w-3.5" /></button>
        </div>
      </div>

      {edit && <EditModal target={edit} onClose={() => setEdit(null)} onSaved={() => { reload(); flash("ok", "Perubahan tersimpan dan tercatat di Riwayat."); }} />}
      {preview && <ChangePreview {...preview} onClose={() => setPreview(null)} onDone={(m) => { reload(); flash("ok", m); }} />}
    </>
  );
}
