import type { Province, Regency, RegencyStatusText, Status } from "./types";

export const REG_FIELDS = [
  "fpk_status", "period_duration", "period_start_year", "period_end_year",
  "last_sk_no", "chairperson_name", "doc_archive_ref",
] as const;
export const PROV_FIELDS = ["fpk_status", "pergub_no", "sk_gub_no", "sk_ref_link","prov_notes","prov_chair"] as const;

export const FIELD_LABEL: Record<string, string> = {
  fpk_status: "Status",
  period_duration: "Lama Periode",
  period_start_year: "Tahun Awal",
  period_end_year: "Tahun Akhir",
  last_sk_no: "No. SK Terakhir",
  chairperson_name: "Nama Ketua",
  doc_archive_ref: "Dokumen Terkait",
  pergub_no: "No. Pergub",
  sk_gub_no: "No. SK Gubernur",
  sk_ref_link: "Tautan/Kode SK", prov_notes:"Keterangan SK",prov_chair:"Ketua provinsi",
};

export const REG_STATUSES: RegencyStatusText[] = [
  "Sudah Terbentuk - SK Aktif",
  "Pernah Terbentuk - SK Tidak Aktif",
  "Belum Terbentuk",
];
export const PROV_STATUSES: Status[] = ["SUDAH", "PERNAH", "BELUM"];

export type Value = string | number | null;
export interface Diff { field: string; from: string | null; to: string | null; value: Value }
export interface ChangeItem {
  kind: "kab" | "prov";
  id: number | string;
  name: string;
  diffs: Diff[];
}
export interface Skipped { label: string; reason: string }
export interface ChangeSet { changes: ChangeItem[]; skipped: Skipped[]; unchanged: number }

const str = (v: unknown): string | null =>
  v === null || v === undefined || String(v).trim() === "" ? null : String(v).trim();

export const normKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function diffObj(old: Record<string, unknown>, next: Record<string, Value>, fields: readonly string[]): Diff[] {
  const out: Diff[] = [];
  for (const f of fields) {
    if (!(f in next)) continue;
    const a = str(old[f]);
    const b = str(next[f]);
    if ((a ?? "") !== (b ?? "")) out.push({ field: f, from: a, to: b, value: b === null ? null : next[f] });
  }
  return out;
}

const looksLikeNik = (s: string | null) => !!s && /\d{16}/.test(s.replace(/[\s.\-]/g, ""));

/** Validasi data kab/kota (nilai gabungan setelah perubahan). */
export function validateRegency(m: Record<string, unknown>): string[] {
  const errs: string[] = [];
  const a = m.period_start_year as number | null | undefined;
  const b = m.period_end_year as number | null | undefined;
  for (const [label, y] of [["Tahun awal", a], ["Tahun akhir", b]] as const) {
    if (y !== null && y !== undefined && (!Number.isInteger(y) || y < 1945 || y > 2100))
      errs.push(`${label} harus berupa angka tahun 1945–2100.`);
  }
  if (typeof a === "number" && typeof b === "number" && b < a)
    errs.push("Tahun akhir tidak boleh lebih kecil dari tahun awal.");
  for (const f of ["doc_archive_ref", "last_sk_no", "chairperson_name"] as const) {
    const v = str(m[f]);
    if (looksLikeNik(v)) errs.push(`${FIELD_LABEL[f]} tidak boleh memuat nomor 16 digit (NIK).`);
    if (v && v.length > 500) errs.push(`${FIELD_LABEL[f]} terlalu panjang (maks. 500 karakter).`);
  }
  const dok = str(m.doc_archive_ref);
  if (dok && /^data:/i.test(dok)) errs.push("Dokumen Terkait hanya boleh berisi kode/nama arsip atau tautan.");
  return errs;
}

export function parseRegStatus(s: string): RegencyStatusText | null {
  const t = s.toLowerCase();
  if (t.includes("belum")) return "Belum Terbentuk";
  if (t.includes("pernah") || t.includes("tidak aktif")) return "Pernah Terbentuk - SK Tidak Aktif";
  if (t.includes("sudah") || t.includes("aktif")) return "Sudah Terbentuk - SK Aktif";
  return null;
}

const COLS: Record<string, string[]> = {
  kode: ["kodeprovinsi", "kodeprov", "kode"],
  prov: ["provinsi", "namaprovinsi"],
  nama: ["kabupatenkota", "kabkota", "namakabkota", "namakabupatenkota", "nama", "kabupaten"],
  status: ["status", "statusfpk"],
  dur: ["lamaperiode", "lama"],
  awal: ["tahunawal", "awal"],
  akhir: ["tahunakhir", "akhir"],
  sk: ["nosk", "nomorsk", "noskterakhir", "nomorskterakhir", "skterakhir"],
  ketua: ["ketua", "namaketua"],
  dok: ["dokumenterkait", "dokumen", "arsip", "referensiarsip", "docarchiveref"],
};

function pick(row: Record<string, string>, key: string): string {
  for (const [h, v] of Object.entries(row)) if (COLS[key].includes(normKey(h))) return v.trim();
  return "";
}

/** Impor: sel kosong = tidak diubah. Hanya memperbarui kab/kota yang sudah ada (tidak menambah baris baru). */
export function buildImportChangeSet(rows: Record<string, string>[], provinces: Province[], regencies: Regency[]): ChangeSet {
  const cs: ChangeSet = { changes: [], skipped: [], unchanged: 0 };
  const byKey = new Map(regencies.map((r) => [`${r.province_kode}|${normKey(r.name)}`, r]));
  const byName = new Map<string, Regency[]>();
  regencies.forEach((r) => byName.set(normKey(r.name), [...(byName.get(normKey(r.name)) ?? []), r]));
  const provByName = new Map<string, string>();
  provinces.forEach((p) => { provByName.set(normKey(p.name), p.kode); provByName.set(normKey(p.short_name), p.kode); });

  const resolved: { line: number; reg: Regency | null; row: Record<string, string>; label: string; err?: string }[] = [];
  rows.forEach((row, i) => {
    const line = i + 2;
    const nama = pick(row, "nama");
    const label = `Baris ${line}: ${nama || "(tanpa nama)"}`;
    if (!nama) return resolved.push({ line, reg: null, row, label, err: "Kolom Kabupaten/Kota kosong." });
    const kodeRaw = pick(row, "kode").replace(/\D/g, "").padStart(2, "0");
    const provName = pick(row, "prov");
    const kode = kodeRaw !== "00" && provinces.some((p) => p.kode === kodeRaw) ? kodeRaw : provName ? provByName.get(normKey(provName)) : undefined;
    let reg: Regency | undefined;
    if (kode) reg = byKey.get(`${kode}|${normKey(nama)}`);
    else {
      const cand = byName.get(normKey(nama)) ?? [];
      if (cand.length === 1) reg = cand[0];
      else if (cand.length > 1) return resolved.push({ line, reg: null, row, label, err: "Nama ambigu; sertakan kolom Provinsi/Kode Provinsi." });
    }
    if (!reg) return resolved.push({ line, reg: null, row, label, err: "Kab/Kota tidak ditemukan di database." });
    resolved.push({ line, reg, row, label });
  });

  const seen = new Map<number, number>();
  resolved.forEach((r) => r.reg && seen.set(r.reg.id, (seen.get(r.reg.id) ?? 0) + 1));

  for (const r of resolved) {
    if (r.err || !r.reg) { cs.skipped.push({ label: r.label, reason: r.err ?? "Tidak dikenali." }); continue; }
    if ((seen.get(r.reg.id) ?? 0) > 1) { cs.skipped.push({ label: r.label, reason: "Data ganda dalam file; hapus salah satu baris." }); continue; }
    const next: Record<string, Value> = {};
    const stat = pick(r.row, "status");
    if (stat) {
      const s = parseRegStatus(stat);
      if (!s) { cs.skipped.push({ label: r.label, reason: `Status tidak dikenali: ${stat}` }); continue; }
      next.fpk_status = s;
    }
    let bad = false;
    for (const [key, field] of [["awal", "period_start_year"], ["akhir", "period_end_year"]] as const) {
      const v = pick(r.row, key);
      if (!v) continue;
      if (!/^\d{4}$/.test(v)) { cs.skipped.push({ label: r.label, reason: `${FIELD_LABEL[field]} tidak valid: ${v}` }); bad = true; break; }
      next[field] = parseInt(v, 10);
    }
    if (bad) continue;
    for (const [key, field] of [["dur", "period_duration"], ["sk", "last_sk_no"], ["ketua", "chairperson_name"], ["dok", "doc_archive_ref"]] as const) {
      const v = pick(r.row, key);
      if (v) next[field] = v;
    }
    const errs = validateRegency({ ...r.reg, ...next });
    if (errs.length) { cs.skipped.push({ label: r.label, reason: errs.join(" ") }); continue; }
    const diffs = diffObj(r.reg as unknown as Record<string, unknown>, next, REG_FIELDS);
    if (diffs.length === 0) cs.unchanged++;
    else cs.changes.push({ kind: "kab", id: r.reg.id, name: `${r.reg.name}`, diffs });
  }
  return cs;
}

export interface BackupFile { app: "fpk-nasional"; version: 1; created_at: string; provinces: Province[]; regencies: Regency[] }

export function makeBackup(provinces: Province[], regencies: Regency[]): BackupFile {
  return { app: "fpk-nasional", version: 1, created_at: new Date().toISOString(), provinces, regencies };
}

/** Restore: menimpa nilai kolom sesuai backup (termasuk mengosongkan). Tidak menghapus/menambah baris. */
export function buildRestoreChangeSet(json: unknown, provinces: Province[], regencies: Regency[]): ChangeSet {
  const b = json as Partial<BackupFile>;
  if (!b || b.app !== "fpk-nasional" || b.version !== 1 || !Array.isArray(b.provinces) || !Array.isArray(b.regencies))
    throw new Error("File bukan backup JSON FPK Nasional yang valid.");
  const cs: ChangeSet = { changes: [], skipped: [], unchanged: 0 };
  const regMap = new Map(regencies.map((r) => [`${r.province_kode}|${normKey(r.name)}`, r]));
  const provMap = new Map(provinces.map((p) => [p.kode, p]));
  const yr = (v: unknown) => (typeof v === "number" ? v : null);

  for (const p of b.provinces) {
    const cur = provMap.get(String(p.kode));
    if (!cur) { cs.skipped.push({ label: `Provinsi ${p.name}`, reason: "Tidak ada di database." }); continue; }
    if (!PROV_STATUSES.includes(p.fpk_status)) { cs.skipped.push({ label: `Provinsi ${p.name}`, reason: "Status tidak valid." }); continue; }
    const next: Record<string, Value> = { fpk_status: p.fpk_status, pergub_no: str(p.pergub_no), sk_gub_no: str(p.sk_gub_no), sk_ref_link: str(p.sk_ref_link), ...("prov_notes" in p ? {prov_notes:str(p.prov_notes),prov_chair:str(p.prov_chair)} : {}) };
    const diffs = diffObj(cur as unknown as Record<string, unknown>, next, PROV_FIELDS);
    if (diffs.length) cs.changes.push({ kind: "prov", id: cur.kode, name: cur.name, diffs }); else cs.unchanged++;
  }
  for (const r of b.regencies) {
    const cur = regMap.get(`${r.province_kode}|${normKey(String(r.name))}`);
    if (!cur) { cs.skipped.push({ label: String(r.name), reason: "Tidak ada di database." }); continue; }
    if (!REG_STATUSES.includes(r.fpk_status)) { cs.skipped.push({ label: cur.name, reason: "Status tidak valid." }); continue; }
    const next: Record<string, Value> = {
      fpk_status: r.fpk_status, period_duration: str(r.period_duration),
      period_start_year: yr(r.period_start_year), period_end_year: yr(r.period_end_year),
      last_sk_no: str(r.last_sk_no), chairperson_name: str(r.chairperson_name), doc_archive_ref: str(r.doc_archive_ref),
    };
    const errs = validateRegency(next);
    if (errs.length) { cs.skipped.push({ label: cur.name, reason: errs.join(" ") }); continue; }
    const diffs = diffObj(cur as unknown as Record<string, unknown>, next, REG_FIELDS);
    if (diffs.length) cs.changes.push({ kind: "kab", id: cur.id, name: cur.name, diffs }); else cs.unchanged++;
  }
  return cs;
}

export type Aksi = "UBAH" | "IMPOR" | "RESTORE";

export const diffText = (d: Diff) => `${FIELD_LABEL[d.field] ?? d.field}: ${d.from ?? "—"} → ${d.to ?? "—"}`;

type LocalClient=ReturnType<typeof import("./local").createClient>;
export async function writeLog(db:LocalClient,_rows:object[]){await db("backup");}
export async function applyChanges(db:LocalClient,items:ChangeItem[],aksi:Aksi,onProgress?:(done:number,total:number)=>void):Promise<{ok:number;failed:string[]}>{
 const result=await db("save",{items,aksi});
 onProgress?.(items.length,items.length);
 return result;
}
