import { feature as topoFeature } from "topojson-client";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { Topology } from "topojson-specification";
import type { Province } from "./types";

export type ProvFeature = Feature<Geometry, Record<string, unknown>>;
export interface GeoResult { fc: FeatureCollection<Geometry, Record<string, unknown>>; source: string; credit: string }

const CREDIT_BPS = "Batas wilayah: BPS (2020) via HDX, CC BY 3.0 IGO";

/** Urutan sumber: lokal dahulu, lalu cadangan daring. */
export const GEO_SOURCES = [
  { name: "File lokal public/geo/provinsi.geojson", url: "/geo/provinsi.geojson", timeout: 8000, credit: CREDIT_BPS },
];

/** Menerima GeoJSON FeatureCollection atau TopoJSON, dan memastikan isinya layak dipakai. */
export function toFeatureCollection(json: unknown): FeatureCollection<Geometry, Record<string, unknown>> {
  const j = json as { type?: string; objects?: Record<string, unknown> };
  let fc: unknown = j;
  if (j?.type === "Topology" && j.objects) {
    const topo = j as unknown as Topology;
    fc = topoFeature(topo, topo.objects[Object.keys(topo.objects)[0]]);
  }
  const f = fc as FeatureCollection<Geometry, Record<string, unknown>>;
  if (!f || f.type !== "FeatureCollection" || !Array.isArray(f.features) || f.features.length < 30)
    throw new Error("Isi peta tidak valid (diharapkan 38 fitur provinsi).");
  return f;
}

let cache: GeoResult | null = null;

export async function loadProvinceGeo(force = false): Promise<{ result?: GeoResult; errors: string[] }> {
  if (cache && !force) return { result: cache, errors: [] };
  const errors: string[] = [];
  for (const s of GEO_SOURCES) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), s.timeout);
    try {
      const r = await fetch(s.url, { signal: ctrl.signal, cache: "force-cache" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const json = await r.json();
      const fc = toFeatureCollection(json);
      const credit = typeof (json as { credit?: unknown }).credit === "string" ? ((json as { credit: string }).credit) : s.credit;
      cache = { fc, source: s.name, credit };
      return { result: cache, errors };
    } catch (e) {
      errors.push(`${s.name}: ${e instanceof Error && e.name === "AbortError" ? "waktu habis" : e instanceof Error ? e.message : "gagal"}`);
    } finally {
      clearTimeout(t);
    }
  }
  return { errors };
}

export async function loadGeoFromFile(file: File): Promise<GeoResult> {
  const json = JSON.parse(await file.text());
  const fc = toFeatureCollection(json);
  cache = { fc, source: `File dimuat manual (${file.name})`, credit: typeof json.credit === "string" ? json.credit : "Batas wilayah: file yang dimuat pengguna" };
  return cache;
}

const CODE_KEYS = ["kode", "code", "KODE", "CODE", "kode_prov", "KDPROV", "kdprov", "kode_provinsi", "id"];
const NAME_KEYS = ["nama", "name", "NAMA", "NAME", "provinsi", "PROVINSI", "WADMPR", "nama_provinsi"];

const normName = (s: string) =>
  s.toLowerCase()
    .replace(/provinsi/g, "")
    .replace(/daerah khusus ibukota|daerah khusus ibu kota/g, "dki")
    .replace(/daerah istimewa/g, "di")
    .replace(/[^a-z0-9]/g, "");

export interface GeoMatch {
  byKode: Map<string, ProvFeature>;
  viaCode: number;
  viaName: number;
  unmatchedFeatures: string[];
  missingProvinces: string[];
}

/** Pencocokan: kode resmi Kemendagri (11–96) lebih dulu, baru fallback nama provinsi. */
export function matchFeatures(fc: GeoResult["fc"], provinces: Province[]): GeoMatch {
  const known = new Set(provinces.map((p) => p.kode));
  const byKode = new Map<string, ProvFeature>();
  const rest: ProvFeature[] = [];
  let viaCode = 0;

  for (const f of fc.features) {
    const props = f.properties ?? {};
    let kode: string | null = null;
    for (const k of CODE_KEYS) {
      const v = props[k];
      if (v === undefined || v === null) continue;
      const m = String(v).match(/\d{2}/);
      if (m && known.has(m[0]) && String(v).replace(/\D/g, "").length === 2) { kode = m[0]; break; }
    }
    if (kode && !byKode.has(kode)) { byKode.set(kode, f); viaCode++; } else rest.push(f);
  }

  const byName = new Map<string, string>();
  provinces.forEach((p) => { if (!byKode.has(p.kode)) { byName.set(normName(p.name), p.kode); byName.set(normName(p.short_name), p.kode); } });
  let viaName = 0;
  const unmatchedFeatures: string[] = [];
  for (const f of rest) {
    const props = f.properties ?? {};
    const nm = NAME_KEYS.map((k) => props[k]).find((v) => typeof v === "string") as string | undefined;
    const kode = nm ? byName.get(normName(nm)) : undefined;
    if (kode && !byKode.has(kode)) { byKode.set(kode, f); viaName++; } else unmatchedFeatures.push(nm ?? "(tanpa nama)");
  }
  const missingProvinces = provinces.filter((p) => !byKode.has(p.kode)).map((p) => p.name);
  return { byKode, viaCode, viaName, unmatchedFeatures, missingProvinces };
}