"use client";

import { useRef, useState } from "react";
import { Loader2, RefreshCw, Upload } from "lucide-react";
import type { GeoMatch, GeoResult } from "@/lib/geo";

/** Status pemuatan peta + tombol pemulihan "Muat GeoJSON Lokal". */
export default function MapStatusBar({
  loading, geo, match, errors, onReload, onFile,
}: {
  loading: boolean; geo: GeoResult | null; match: GeoMatch | null; errors: string[];
  onReload: () => void; onFile: (f: File) => Promise<string | null>;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [fileErr, setFileErr] = useState("");
  return (
    <div className="space-y-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        {loading && <span className="flex items-center gap-1 text-slate-500"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Memuat peta…</span>}
        {geo && match && (
          <span className="text-slate-600">
            Sumber: <b>{geo.source}</b> · {match.byKode.size} dari 38 provinsi cocok
            ({match.viaCode} via kode Kemendagri{match.viaName > 0 ? `, ${match.viaName} via nama` : ""})
          </span>
        )}
        <button onClick={onReload} className="ml-auto flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold hover:bg-slate-50">
          <RefreshCw className="h-3.5 w-3.5" /> Muat ulang
        </button>
        <button onClick={() => ref.current?.click()} className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold hover:bg-slate-50">
          <Upload className="h-3.5 w-3.5" /> Muat GeoJSON Lokal
        </button>
        <input ref={ref} type="file" accept=".json,.geojson,.topojson" className="hidden"
          onChange={async (e) => { const f = e.target.files?.[0]; if (f) setFileErr((await onFile(f)) ?? ""); e.target.value = ""; }} />
      </div>
      {!loading && !geo && (
        <p className="rounded-lg bg-red-50 p-3 text-red-700">
          Peta gagal dimuat dari semua sumber. Jika jaringan kantor memblokir unduhan, simpan file batas provinsi (GeoJSON/TopoJSON) lalu klik <b>Muat GeoJSON Lokal</b>.
          <span className="mt-1 block text-[11px] text-red-600">{errors.join(" | ")}</span>
        </p>
      )}
      {geo && match && (match.missingProvinces.length > 0 || match.unmatchedFeatures.length > 0) && (
        <p className="rounded-lg bg-amber-50 p-3 text-amber-900">
          Pencocokan belum lengkap. Provinsi tanpa bentuk peta: {match.missingProvinces.join(", ") || "-"}. Bentuk peta tanpa pasangan: {match.unmatchedFeatures.join(", ") || "-"}.
        </p>
      )}
      {fileErr && <p className="rounded-lg bg-red-50 p-3 text-red-700">{fileErr}</p>}
    </div>
  );
}
