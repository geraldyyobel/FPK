"use client";

import { useMemo, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { AlertTriangle, Loader2, Trophy } from "lucide-react";
import { useData } from "@/components/DataProvider";
import { ISLAND_ORDER, NAVY, STATUS_COLOR, STATUS_LABEL } from "@/lib/constants";
import { buildEntities, count, detectAnomalies, filterEntities, pct } from "@/lib/stats";
import type { Scope, Status } from "@/lib/types";

const STATUSES: Status[] = ["SUDAH", "PERNAH", "BELUM"];
const fmt = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

export default function OverviewPage() {
  const { provinces, regencies, loading, error } = useData();
  const [scope, setScope] = useState<Scope>("gab");
  const [island, setIsland] = useState("");
  const [provKode, setProvKode] = useState("");
  const [status, setStatus] = useState("");
  const [topMode, setTopMode] = useState<"pulau" | "prov">("pulau");
  const [showAnomaly, setShowAnomaly] = useState(false);

  const all = useMemo(() => buildEntities(provinces, regencies), [provinces, regencies]);
  const filtered = useMemo(
    () => filterEntities(all, { scope, island, provKode, status }),
    [all, scope, island, provKode, status]
  );
  const anomalies = useMemo(() => detectAnomalies(regencies), [regencies]);

  // Data sebaran pulau mengikuti scope, tetapi tidak difilter pulau agar semua batang tetap tampil.
  const islandData = useMemo(() => {
    const base = filterEntities(all, { scope, island: "", provKode: "", status: "" });
    return ISLAND_ORDER.map((p) => ({ name: p, ...count(base.filter((e) => e.island === p)) }));
  }, [all, scope]);

  const provData = useMemo(() => {
    const base = filterEntities(all, { scope, island, provKode: "", status: "" });
    return provinces
      .filter((p) => !island || p.island_group === island)
      .map((p) => ({ name: p.short_name, ...count(base.filter((e) => e.provKode === p.kode)) }));
  }, [all, provinces, scope, island]);

  const c = count(filtered);
  const nasional = count(filterEntities(all, { scope, island: "", provKode: "", status: "" }));

  const topList = useMemo(() => {
    if (topMode === "pulau") {
      return islandData
        .map((d) => ({ name: d.name, rate: pct(d.SUDAH, d.total), n: d.SUDAH, total: d.total }))
        .sort((a, b) => b.rate - a.rate);
    }
    return provinces
      .map((p) => {
        const k = count(
          regencies
            .filter((r) => r.province_kode === p.kode)
            .map((r) => ({ status: buildEntities([], [r])[0].status }))
        );
        return { name: p.name, rate: pct(k.SUDAH, k.total), n: k.SUDAH, total: k.total };
      })
      .filter((x) => x.total > 0)
      .sort((a, b) => b.rate - a.rate)
      .slice(0, 5);
  }, [topMode, islandData, provinces, regencies]);

  if (loading)
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Memuat data…
      </div>
    );
  if (error)
    return <div className="soft-card p-4 text-sm text-red-700">Gagal memuat data: {error}</div>;

  const kpis = [
    { label: "Total Entitas", value: c.total, color: NAVY },
    { label: "Sudah Terbentuk", value: c.SUDAH, color: STATUS_COLOR.SUDAH },
    { label: "Pernah Terbentuk", value: c.PERNAH, color: STATUS_COLOR.PERNAH },
    { label: "Belum Dibentuk", value: c.BELUM, color: STATUS_COLOR.BELUM },
    { label: "Capaian Aktif", value: `${fmt(pct(c.SUDAH, c.total))}%`, color: STATUS_COLOR.SUDAH },
    { label: "Data Perlu Dicek", value: anomalies.length, color: "#d97706" },
  ];

  const select = "rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs";

  return (
    <>
      {/* Bar filter */}
      <div className="soft-card flex flex-wrap items-center gap-2 p-3">
        <select className={select} value={scope} onChange={(e) => { setScope(e.target.value as Scope); }}>
          <option value="gab">Gabungan (552)</option>
          <option value="kab">Kabupaten/Kota (514)</option>
          <option value="prov">Provinsi (38)</option>
        </select>
        <select className={select} value={island} onChange={(e) => { setIsland(e.target.value); setProvKode(""); }}>
          <option value="">Semua Pulau</option>
          {ISLAND_ORDER.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select className={select} value={provKode} onChange={(e) => setProvKode(e.target.value)}>
          <option value="">Semua Provinsi</option>
          {provinces.filter((p) => !island || p.island_group === island).map((p) => (
            <option key={p.kode} value={p.kode}>{p.name}</option>
          ))}
        </select>
        <select className={select} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Semua Status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        {(island || provKode || status) && (
          <button className="text-xs font-semibold text-blue-700" onClick={() => { setIsland(""); setProvKode(""); setStatus(""); }}>
            Atur ulang
          </button>
        )}
        <button
          onClick={() => setShowAnomaly((v) => !v)}
          className="ml-auto flex items-center gap-1 rounded-full border border-amber-200 bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900"
        >
          <AlertTriangle className="h-3.5 w-3.5" /> {anomalies.length} perlu cek
        </button>
      </div>

      {showAnomaly && (
        <div className="soft-card divide-y divide-slate-100">
          {anomalies.length === 0 && <p className="p-4 text-sm text-slate-500">Tidak ada anomali data.</p>}
          {anomalies.map((a) => (
            <div key={a.regency.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
              <span className="font-semibold">{a.regency.name}</span>
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">{a.alasan}</span>
            </div>
          ))}
        </div>
      )}

      {/* 6 KPI */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map((k) => (
          <div key={k.label} className="soft-card p-3">
            <p className="text-[11px] font-semibold text-slate-500">{k.label}</p>
            <p className="mt-1 text-2xl font-extrabold" style={{ color: k.color }}>{k.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Sebaran per pulau */}
        <div className="soft-card p-4 lg:col-span-2">
          <h2 className="mb-1 text-sm font-bold text-navy">Sebaran per Pulau</h2>
          <p className="mb-2 text-[11px] text-slate-500">Klik batang untuk memfilter pulau.</p>
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={islandData}>
                <defs>
                  {STATUSES.map((s) => (
                    <pattern key={s} id={`hatch-${s}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                      <rect width="8" height="8" fill={STATUS_COLOR[s]} />
                      <rect width="3" height="8" fill={NAVY} />
                    </pattern>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                {STATUSES.map((s) => (
                  <Bar key={s} dataKey={s} name={STATUS_LABEL[s]} stackId="a" cursor="pointer"
                    onClick={(d: { name?: string }) => { setIsland(island === d.name ? "" : d.name ?? ""); setProvKode(""); }}>
                    {islandData.map((d) => (
                      <Cell key={d.name} fill={island === d.name ? `url(#hatch-${s})` : STATUS_COLOR[s]} />
                    ))}
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Status pembentukan */}
        <div className="soft-card space-y-3 p-4">
          <h2 className="text-sm font-bold text-navy">Status Pembentukan</h2>
          {STATUSES.map((s) => (
            <div key={s}>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-semibold">{STATUS_LABEL[s]}</span>
                <span>{c[s]} ({fmt(pct(c[s], c.total))}%)</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100">
                <div className="h-2.5 rounded-full" style={{ width: `${pct(c[s], c.total)}%`, background: STATUS_COLOR[s] }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Capaian tertinggi */}
        <div className="soft-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-navy">Capaian Tertinggi</h2>
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
              {(["pulau", "prov"] as const).map((m) => (
                <button key={m} onClick={() => setTopMode(m)}
                  className={`rounded-md px-2 py-1 ${topMode === m ? "bg-white shadow-sm" : "text-slate-500"}`}>
                  {m === "pulau" ? "Per Pulau" : "Top Provinsi"}
                </button>
              ))}
            </div>
          </div>
          <ol className="space-y-2">
            {topList.map((t, i) => (
              <li key={t.name} className="flex items-center gap-2 text-xs">
                <span className="w-5 text-right font-bold text-slate-400">{i + 1}</span>
                <span className="w-32 truncate font-semibold">{t.name}</span>
                <div className="h-2 flex-1 rounded-full bg-slate-100">
                  <div className="h-2 rounded-full bg-sudah" style={{ width: `${t.rate}%` }} />
                </div>
                <span className="w-16 text-right">{fmt(t.rate)}%</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Capaian aktif nasional */}
        <div className="soft-card flex flex-col justify-center gap-3 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-green-50 text-sudah">
              <Trophy className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-navy">Capaian Aktif Nasional</h2>
              <p className="text-[11px] text-slate-500">{nasional.SUDAH} dari {nasional.total} entitas berstatus SK Aktif</p>
            </div>
            <span className="ml-auto text-3xl font-extrabold text-sudah">{fmt(pct(nasional.SUDAH, nasional.total))}%</span>
          </div>
          <div className="h-3 rounded-full bg-slate-100">
            <div className="h-3 rounded-full bg-sudah" style={{ width: `${pct(nasional.SUDAH, nasional.total)}%` }} />
          </div>
        </div>
      </div>

      {/* Bertumpuk 38 provinsi */}
      <div className="soft-card p-4">
        <h2 className="mb-2 text-sm font-bold text-navy">Sebaran per Provinsi</h2>
        <div className="h-80 overflow-x-auto">
          <div className="h-full min-w-[900px]">
            <ResponsiveContainer>
              <BarChart data={provData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 9 }} interval={0} angle={-60} textAnchor="end" height={70} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                {STATUSES.map((s) => (
                  <Bar key={s} dataKey={s} name={STATUS_LABEL[s]} stackId="a" fill={STATUS_COLOR[s]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </>
  );
}
