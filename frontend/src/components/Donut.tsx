import { STATUS_COLOR } from "@/lib/constants";
import type { Counts } from "@/lib/stats";

/** Donat SVG murni (tanpa animasi) agar hasil ekspor PNG/PDF stabil. */
export default function Donut({ counts, size = 90, thick = 14, center }: { counts: Counts; size?: number; thick?: number; center?: string }) {
  const r = (size - thick) / 2;
  const c = 2 * Math.PI * r;
  const mid = size / 2;
  let offset = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={mid} cy={mid} r={r} fill="none" stroke="#e2e8f0" strokeWidth={thick} />
      {(["SUDAH", "PERNAH", "BELUM"] as const).map((s) => {
        const len = counts.total ? (c * counts[s]) / counts.total : 0;
        const el = len > 0 && (
          <circle key={s} cx={mid} cy={mid} r={r} fill="none" stroke={STATUS_COLOR[s]} strokeWidth={thick}
            strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} transform={`rotate(-90 ${mid} ${mid})`} />
        );
        offset += len;
        return el;
      })}
      <text x={mid} y={mid} textAnchor="middle" dominantBaseline="central" fontSize={size * 0.22} fontWeight={800} fill="#0c2340">
        {center ?? counts.total}
      </text>
    </svg>
  );
}
