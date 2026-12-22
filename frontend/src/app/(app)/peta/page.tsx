"use client";

import { useMemo, useState } from "react";
import { Loader2, Pencil, Search } from "lucide-react";
import { useData } from "@/components/DataProvider";
import { useProvinceGeo } from "@/components/useGeo";
import IndonesiaMap from "@/components/IndonesiaMap";
import MapStatusBar from "@/components/MapStatusBar";
import EditModal, { type EditTarget } from "@/components/EditModal";
import { REGENCY_STATUS_TO_STATUS, STATUS_COLOR, STATUS_LABEL } from "@/lib/constants";
import { count, pct } from "@/lib/stats";
import type { Status } from "@/lib/types";

const STATUSES: Status[] = ["SUDAH", "PERNAH", "BELUM"];

export default function PetaPage() {
  const { provinces, regencies, loading, error, reload } = useData();
  const { geo, match, errors, loading: geoLoading, reload: reloadGeo, loadFile } = useProvinceGeo(provinces);
  const [selected, setSelected] = useState("");
  const [focusKab, setFocusKab] = useState<number | null>(null);
  const [hover, setHover] = useState<{ kode: string; x: number; y: number } | null>(null);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<EditTarget | null>(null);

  const provMap = useMemo(() => new Map(provinces.map((p) => [p.kode, p])), [provinces]);
  const kabByProv = useMemo(() => {
    const m = new Map<string, typeof regencies>();
    regencies.forEach((r) => m.set(r.province_kode, [...(m.get(r.province_kode) ?? []), r]));
    return m;
  }, [regencies]);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return [
      ...provinces.filter((p) => p.name.toLowerCase().includes(t)).slice(0, 5).map((p) => ({ key: `p${p.kode}`, label: p.name, sub: "Provinsi", kode: p.kode, kab: null as number | null })),
      ...regencies.filter((r) => r.name.toLowerCase().includes(t)).slice(0, 8).map((r) => ({ key: `k${r.id}`, label: r.name, sub: provMap.get(r.province_kode)?.name ?? "", kode: r.province_kode, kab: r.id })),
    ].slice(0, 10);
  }, [q, provinces, regencies, provMap]);

  if (loading) return <div className="flex justify-center gap-2 py-24 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Memuat data…</div>;
  if (error) return <div className="soft-card p-4 text-sm text-red-700">Gagal memuat data: {error}</div>;

  const sel = selected ? provMap.get(selected) : undefined;
  const selKab = sel ? kabByProv.get(sel.kode) ?? [] : [];
  const selCount = count(selKab.map((r) => ({ status: REGENCY_STATUS_TO_STATUS[r.fpk_status] })));
  const hov = hover ? provMap.get(hover.kode) : undefined;
  const hovCount = hover ? count((kabByProv.get(hover.kode) ?? []).map((r) => ({ status: REGENCY_STATUS_TO_STATUS[r.fpk_status] }))) : null;

  return (
    <>
      <div className="soft-card space-y-3 p-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari provinsi atau kabupaten/kota…"
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm" />
          {results.length > 0 && (
            <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
              {results.map((r) => (
                <li key={r.key}>
                  <button className="flex w-full justify-between px-3 py-2 text-left text-xs hover:bg-slate-50"
                    onClick={() => { setSelected(r.kode); setFocusKab(r.kab); setQ(""); }}>
                    <span className="font-semibold">{r.label}</span><span className="text-slate-400">{r.sub}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <MapStatusBar loading={geoLoading} geo={geo} match={match} errors={errors} onReload={reloadGeo} onFile={loadFile} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="soft-card relative p-3 lg:col-span-2">
          {match ? (
            <div className="relative" onMouseLeave={() => setHover(null)}>
              <IndonesiaMap
                features={match.byKode}
                colorOf={(k) => STATUS_COLOR[provMap.get(k)?.fpk_status ?? "BELUM"]}
                selected={selected}
                onSelect={(k) => { setSelected(k); setFocusKab(null); }}
                onHover={(k, e) => {
                  if (!k) return setHover(null);
                  const box = (e.currentTarget as SVGPathElement).ownerSVGElement!.getBoundingClientRect();
                  setHover({ kode: k, x: e.clientX - box.left, y: e.clientY - box.top });
                }}
              />
              {hover && hov && hovCount && (
                <div className="pointer-events-none absolute z-10 rounded-lg bg-slate-900/90 px-2.5 py-1.5 text-[11px] text-white shadow"
                  style={{ left: Math.min(hover.x + 12, 600), top: hover.y + 12 }}>
                  <p className="font-bold">{hov.name}</p>
                  <p>Provinsi: {STATUS_LABEL[hov.fpk_status]}</p>
                  <p>Kab/Kota: {hovCount.SUDAH} sudah · {hovCount.PERNAH} pernah · {hovCount.BELUM} belum</p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">{geoLoading ? "Memuat peta…" : "Peta belum tersedia."}</div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px]">
            {STATUSES.map((s) => (
              <span key={s} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm" style={{ background: STATUS_COLOR[s] }} />{STATUS_LABEL[s]}</span>
            ))}
            {geo && <span className="ml-auto text-slate-400">{geo.credit}</span>}
          </div>
        </div>

        <div className="soft-card max-h-[640px] overflow-y-auto p-4">
          {!sel ? (
            <p className="text-sm text-slate-500">Klik sebuah provinsi pada peta, atau gunakan kolom pencarian, untuk melihat rincian.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-navy">{sel.name}</h2>
                  <p className="text-xs text-slate-500">Kode {sel.kode} · {sel.island_group}</p>
                </div>
                <button onClick={() => setEdit({ kind: "prov", row: sel })} className="flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50">
                  <Pencil className="h-3 w-3" /> Edit
                </button>
              </div>
              <p className="flex items-center gap-2 text-xs font-semibold">
                <span className="h-3 w-3 rounded-full" style={{ background: STATUS_COLOR[sel.fpk_status] }} /> FPK Provinsi: {STATUS_LABEL[sel.fpk_status]}
              </p>
              <div className="space-y-1.5">
                {STATUSES.map((s) => (
                  <div key={s}>
                    <div className="flex justify-between text-[11px]"><span>{STATUS_LABEL[s]}</span><span>{selCount[s]} ({pct(selCount[s], selCount.total).toFixed(0)}%)</span></div>
                    <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full" style={{ width: `${pct(selCount[s], selCount.total)}%`, background: STATUS_COLOR[s] }} /></div>
                  </div>
                ))}
              </div>
              <h3 className="pt-1 text-xs font-bold uppercase text-slate-500">Kabupaten/Kota ({selKab.length})</h3>
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {selKab.map((r) => (
                  <li key={r.id} className={`flex items-center gap-2 px-2.5 py-1.5 text-xs ${focusKab === r.id ? "bg-blue-50" : ""}`}>
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: STATUS_COLOR[REGENCY_STATUS_TO_STATUS[r.fpk_status]] }} />
                    <span className="flex-1">{r.name}</span>
                    <button aria-label={`Edit ${r.name}`} className="rounded p-1 hover:bg-blue-50"
                      onClick={() => setEdit({ kind: "kab", row: r, provName: sel.name })}><Pencil className="h-3 w-3 text-blue-700" /></button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {edit && <EditModal target={edit} onClose={() => setEdit(null)} onSaved={() => reload()} />}
    </>
  );
}
