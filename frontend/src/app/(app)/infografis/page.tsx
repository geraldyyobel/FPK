"use client";

import { useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Download, Loader2, Printer } from "lucide-react";
import { useData } from "@/components/DataProvider";
import { useProvinceGeo } from "@/components/useGeo";
import IndonesiaMap from "@/components/IndonesiaMap";
import MapStatusBar from "@/components/MapStatusBar";
import Donut from "@/components/Donut";
import { BASELINE, ISLAND_ORDER, STATUS_COLOR, STATUS_LABEL, TAHUN_LAPORAN } from "@/lib/constants";
import { buildEntities, count, pct } from "@/lib/stats";
import { todayStamp } from "@/lib/download";
import type { Status } from "@/lib/types";

const STATUSES: Status[] = ["SUDAH", "PERNAH", "BELUM"];
const fmt = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });
const delta = (n: number) => (n === 0 ? "±0" : n > 0 ? `+${n}` : `${n}`);

export default function InfografisPage() {
  const { provinces, regencies, loading, error } = useData();
  const { geo, match, errors, loading: geoLoading, reload: reloadGeo, loadFile } = useProvinceGeo(provinces);
  const sheet = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(3);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const all = useMemo(() => buildEntities(provinces, regencies), [provinces, regencies]);
  const provC = useMemo(() => count(all.filter((e) => e.scope === "prov")), [all]);
  const kabC = useMemo(() => count(all.filter((e) => e.scope === "kab")), [all]);
  const gabC = useMemo(() => count(all), [all]);
  const islands = useMemo(() => ISLAND_ORDER.map((n) => ({
    name: n, prov: count(all.filter((e) => e.scope === "prov" && e.island === n)),
    kab: count(all.filter((e) => e.scope === "kab" && e.island === n)), gab: count(all.filter((e) => e.island === n)),
  })), [all]);
  const barData = useMemo(() => provinces.map((p) => ({ name: p.short_name, ...count(all.filter((e) => e.provKode === p.kode)) })), [provinces, all]);
  const provMap = useMemo(() => new Map(provinces.map((p) => [p.kode, p])), [provinces]);

  async function png() {
    if (!sheet.current) return;
    setBusy(true); setMsg("");
    try {
      const { toPng } = await import("html-to-image");
      const url = await toPng(sheet.current, { pixelRatio: scale, backgroundColor: "#ffffff", cacheBust: true });
      const a = document.createElement("a");
      a.href = url; a.download = `infografis-fpk-nasional-${todayStamp()}.png`; a.click();
    } catch (e) { setMsg(`Gagal membuat PNG: ${e instanceof Error ? e.message : "kesalahan tidak diketahui"}`); }
    setBusy(false);
  }

  if (loading) return <div className="flex justify-center gap-2 py-24 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Memuat data…</div>;
  if (error) return <div className="soft-card p-4 text-sm text-red-700">Gagal memuat data: {error}</div>;

  const tanggal = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  const sectionTitle = "mb-2 border-l-4 border-[#0c2340] pl-2 text-[13px] font-extrabold uppercase text-[#0c2340]";
  const blocks = [
    { label: "TOTAL ENTITAS", sub: "38 Provinsi + 514 Kab/Kota", value: gabC.total, bg: "#002060", fg: "#fff" },
    { label: "SUDAH TERBENTUK", sub: "SK Aktif", value: gabC.SUDAH, bg: "#009a44", fg: "#fff" },
    { label: "PERNAH TERBENTUK", sub: "SK Tidak Aktif", value: gabC.PERNAH, bg: "#ffd400", fg: "#0f172a" },
    { label: "BELUM DIBENTUK", sub: "Belum ada FPK", value: gabC.BELUM, bg: "#e60000", fg: "#fff" },
    { label: "CAPAIAN AKTIF", sub: "Sudah / Total", value: `${fmt(pct(gabC.SUDAH, gabC.total))}%`, bg: "#fff", fg: "#002060", border: "3px solid #002060" },
  ];

  return (
    <>
      <div className="soft-card no-print flex flex-wrap items-center gap-2 p-3">
        <h2 className="mr-auto text-sm font-bold text-navy">Generator Infografis Laporan Pimpinan</h2>
        <label className="flex items-center gap-1 text-xs font-semibold">Resolusi PNG
          <select value={scale} onChange={(e) => setScale(Number(e.target.value))} className="rounded-lg border border-slate-300 px-2 py-1">
            <option value={2}>2x (HD)</option><option value={3}>3x (Sangat Tajam)</option>
          </select>
        </label>
        <button onClick={png} disabled={busy || !match} className="flex items-center gap-1.5 rounded-lg bg-navy px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Unduh PNG
        </button>
        <button onClick={() => window.print()} disabled={!match} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold disabled:opacity-50">
          <Printer className="h-3.5 w-3.5" /> Cetak / Simpan PDF
        </button>
        <div className="w-full"><MapStatusBar loading={geoLoading} geo={geo} match={match} errors={errors} onReload={reloadGeo} onFile={loadFile} /></div>
        {msg && <p className="w-full rounded-lg bg-red-50 p-2 text-xs text-red-700">{msg}</p>}
        <p className="w-full text-[11px] text-slate-500">Saat mencetak, pilih tujuan &quot;Simpan sebagai PDF&quot;, ukuran A4, margin Tidak Ada, dan aktifkan &quot;Grafik latar belakang&quot;.</p>
      </div>

      <div className="overflow-x-auto pb-4">
        <div id="infographic-sheet" ref={sheet} className="mx-auto bg-white" style={{ width: 794, color: "#0f172a" }}>
          {/* Header */}
          <div style={{ background: "#0c2340", color: "#fff", padding: "20px 28px" }}>
            <p style={{ fontSize: 11, letterSpacing: 1.5, opacity: 0.8 }}>DIREKTORAT JENDERAL POLITIK DAN PEMERINTAHAN UMUM</p>
            <h1 style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.2, marginTop: 6 }}>DATABASE FORUM PEMBAURAN KEBANGSAAN (FPK) NASIONAL</h1>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
              <span style={{ background: "#ffd400", color: "#0c2340", fontWeight: 800, fontSize: 13, padding: "3px 12px", borderRadius: 999 }}>TAHUN {TAHUN_LAPORAN}</span>
              <span style={{ fontSize: 12 }}>Data per tanggal {tanggal}</span>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", fontSize: 11 }}>
              {STATUSES.map((s) => {
                const d = gabC[s] - BASELINE.gabungan[s];
                return (
                  <span key={s} style={{ background: "rgba(255,255,255,0.14)", border: "1px solid rgba(255,255,255,0.35)", borderRadius: 999, padding: "2px 10px" }}>
                    {STATUS_LABEL[s].split(" (")[0]}: <b>{delta(d)}</b> dari baseline
                  </span>
                );
              })}
              <span style={{ opacity: 0.7, alignSelf: "center" }}>Baseline: {BASELINE.label}</span>
            </div>
          </div>

          <div style={{ padding: "18px 28px", display: "grid", gap: 18 }}>
            {/* Peta */}
            <section style={{ breakInside: "avoid" }}>
              <h2 className={sectionTitle}>Peta Sebaran FPK Provinsi</h2>
              {match ? (
                <IndonesiaMap features={match.byKode} colorOf={(k) => STATUS_COLOR[provMap.get(k)?.fpk_status ?? "BELUM"]} width={738} height={290} />
              ) : (
                <div style={{ height: 200, display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 12 }}>Peta belum dimuat</div>
              )}
              <div style={{ display: "flex", gap: 14, fontSize: 10, marginTop: 4, flexWrap: "wrap" }}>
                {STATUSES.map((s) => (<span key={s} style={{ display: "flex", alignItems: "center", gap: 5 }}><i style={{ width: 11, height: 11, background: STATUS_COLOR[s], display: "inline-block", borderRadius: 2 }} />{STATUS_LABEL[s]}</span>))}
              </div>
            </section>

            {/* 8 donat pulau */}
            <section style={{ breakInside: "avoid" }}>
              <h2 className={sectionTitle}>Capaian per Pulau (Provinsi + Kab/Kota)</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
                {islands.map((i) => (
                  <div key={i.name} style={{ textAlign: "center", border: "1px solid #e2e8f0", borderRadius: 10, padding: "8px 4px" }}>
                    <Donut counts={i.gab} size={92} thick={14} />
                    <p style={{ fontSize: 11, fontWeight: 800, color: "#0c2340", marginTop: 2 }}>{i.name}</p>
                    <p style={{ fontSize: 9, color: "#475569" }}>Aktif {fmt(pct(i.gab.SUDAH, i.gab.total))}%</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Batang bertumpuk */}
            <section style={{ breakInside: "avoid" }}>
              <h2 className={sectionTitle}>Sebaran per Provinsi (38 Provinsi)</h2>
              <BarChart width={738} height={290} data={barData} margin={{ top: 4, right: 4, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" interval={0} angle={-65} textAnchor="end" height={64} tick={{ fontSize: 8 }} />
                <YAxis tick={{ fontSize: 9 }} />
                {STATUSES.map((s) => (<Bar key={s} dataKey={s} stackId="a" fill={STATUS_COLOR[s]} isAnimationActive={false} />))}
              </BarChart>
            </section>

            {/* 3 donat nasional */}
            <section style={{ breakInside: "avoid" }}>
              <h2 className={sectionTitle}>Capaian Nasional</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, textAlign: "center" }}>
                {([["Provinsi", provC], ["Kabupaten/Kota", kabC], ["Gabungan", gabC]] as const).map(([l, c]) => (
                  <div key={l} style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: 8 }}>
                    <Donut counts={c} size={130} thick={20} />
                    <p style={{ fontSize: 12, fontWeight: 800, color: "#0c2340" }}>{l} ({c.total})</p>
                    <p style={{ fontSize: 10, color: "#475569" }}>{c.SUDAH} sudah · {c.PERNAH} pernah · {c.BELUM} belum</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Statistik nasional */}
            <section style={{ breakInside: "avoid" }}>
              <h2 className={sectionTitle}>Statistik Nasional</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
                {blocks.map((b) => (
                  <div key={b.label} style={{ background: b.bg, color: b.fg, border: b.border, borderRadius: 8, padding: "12px 6px", textAlign: "center" }}>
                    <p style={{ fontSize: 26, fontWeight: 800, lineHeight: 1 }}>{b.value}</p>
                    <p style={{ fontSize: 9, fontWeight: 800, marginTop: 6 }}>{b.label}</p>
                    <p style={{ fontSize: 8, opacity: 0.85 }}>{b.sub}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Tabel rekap */}
            <section style={{ breakInside: "avoid" }}>
              <h2 className={sectionTitle}>Rekapitulasi per Pulau</h2>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10 }}>
                <thead>
                  <tr style={{ background: "#0c2340", color: "#fff" }}>
                    {["Pulau", "Prov.", "Prov. Sudah", "Kab/Kota", "Sudah", "Pernah", "Belum", "% Aktif"].map((h) => (<th key={h} style={{ padding: "5px 6px", textAlign: h === "Pulau" ? "left" : "right" }}>{h}</th>))}
                  </tr>
                </thead>
                <tbody>
                  {islands.map((i, k) => (
                    <tr key={i.name} style={{ background: k % 2 ? "#f8fafc" : "#fff" }}>
                      <td style={{ padding: "4px 6px", fontWeight: 700 }}>{i.name}</td>
                      {[i.prov.total, i.prov.SUDAH, i.kab.total, i.kab.SUDAH, i.kab.PERNAH, i.kab.BELUM].map((v, n) => (<td key={n} style={{ padding: "4px 6px", textAlign: "right" }}>{v}</td>))}
                      <td style={{ padding: "4px 6px", textAlign: "right", fontWeight: 700 }}>{fmt(pct(i.gab.SUDAH, i.gab.total))}%</td>
                    </tr>
                  ))}
                  <tr style={{ background: "#e2e8f0", fontWeight: 800 }}>
                    <td style={{ padding: "5px 6px" }}>NASIONAL</td>
                    {[provC.total, provC.SUDAH, kabC.total, kabC.SUDAH, kabC.PERNAH, kabC.BELUM].map((v, n) => (<td key={n} style={{ padding: "5px 6px", textAlign: "right" }}>{v}</td>))}
                    <td style={{ padding: "5px 6px", textAlign: "right" }}>{fmt(pct(gabC.SUDAH, gabC.total))}%</td>
                  </tr>
                </tbody>
              </table>
            </section>
          </div>

          {/* Footer */}
          <div style={{ background: "#0c2340", color: "#fff", padding: "12px 28px", fontSize: 10, lineHeight: 1.5 }}>
            <p><b>Dasar Hukum:</b> Permendagri Nomor 34 Tahun 2006</p>
            <p>Sub Direktorat Pembauran dan Sejarah Kebangsaan, Direktorat Bina Ideologi, Karakter, dan Wawasan Kebangsaan, Direktorat Jenderal Politik dan Pemerintahan Umum</p>
            {geo && <p style={{ opacity: 0.7, marginTop: 2 }}>{geo.credit}</p>}
          </div>
        </div>
      </div>
    </>
  );
}
