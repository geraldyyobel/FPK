import { REGENCY_STATUS_TO_STATUS } from "./constants";
import type { Entity, Province, Regency, Scope, Status } from "./types";

export interface Counts {
  total: number;
  SUDAH: number;
  PERNAH: number;
  BELUM: number;
}

export function buildEntities(provinces: Province[], regencies: Regency[]): Entity[] {
  const island = new Map(provinces.map((p) => [p.kode, p.island_group]));
  const provEntities: Entity[] = provinces.map((p) => ({
    key: `p-${p.kode}`,
    name: p.name,
    scope: "prov",
    provKode: p.kode,
    island: p.island_group,
    status: p.fpk_status,
  }));
  const kabEntities: Entity[] = regencies.map((r) => ({
    key: `k-${r.id}`,
    name: r.name,
    scope: "kab",
    provKode: r.province_kode,
    island: island.get(r.province_kode) ?? "-",
    status: REGENCY_STATUS_TO_STATUS[r.fpk_status],
  }));
  return [...kabEntities, ...provEntities];
}

export function filterEntities(
  all: Entity[],
  f: { scope: Scope; island: string; provKode: string; status: string }
): Entity[] {
  return all.filter(
    (e) =>
      (f.scope === "gab" || e.scope === f.scope) &&
      (!f.island || e.island === f.island) &&
      (!f.provKode || e.provKode === f.provKode) &&
      (!f.status || e.status === f.status)
  );
}

export function count(list: { status: Status }[]): Counts {
  const c: Counts = { total: list.length, SUDAH: 0, PERNAH: 0, BELUM: 0 };
  list.forEach((e) => {
    c[e.status] += 1;
  });
  return c;
}

export const pct = (n: number, d: number) => (d === 0 ? 0 : (n / d) * 100);

export interface Anomaly {
  regency: Regency;
  alasan: string;
}

/** Deteksi data yang perlu dicek: tahun terbalik, penanda [PERLU CEK], atau lama periode tidak sesuai. */
export function detectAnomalies(regencies: Regency[]): Anomaly[] {
  const out: Anomaly[] = [];
  for (const r of regencies) {
    const a = r.period_start_year;
    const b = r.period_end_year;
    const lama = parseInt(r.period_duration ?? "", 10);
    if (r.last_sk_no && r.last_sk_no.includes("PERLU CEK")) {
      out.push({ regency: r, alasan: "Tahun akhir lebih kecil dari tahun awal" });
    } else if (a != null && b != null && b < a) {
      out.push({ regency: r, alasan: "Tahun akhir lebih kecil dari tahun awal" });
    } else if (a != null && b != null && !isNaN(lama) && Math.abs(b - a - lama) > 1) {
      out.push({
        regency: r,
        alasan: `Lama periode ${lama} tahun tidak sesuai rentang ${a}–${b}`,
      });
    }
  }
  return out;
}
