"use client";

import { useMemo } from "react";
import { geoMercator, geoPath } from "d3-geo";
import type { ProvFeature } from "@/lib/geo";

interface Props {
  features: Map<string, ProvFeature>;
  colorOf: (kode: string) => string;
  selected?: string;
  onSelect?: (kode: string) => void;
  onHover?: (kode: string | null, e: React.MouseEvent) => void;
  width?: number;
  height?: number;
}

export default function IndonesiaMap({ features, colorOf, selected, onSelect, onHover, width = 960, height = 380 }: Props) {
  const paths = useMemo(() => {
    const all = Array.from(features.values());
    const proj = geoMercator().fitExtent([[6, 6], [width - 6, height - 6]], { type: "FeatureCollection", features: all });
    const gen = geoPath(proj);
    return Array.from(features.entries()).map(([kode, f]) => ({ kode, d: gen(f) ?? "" }));
  }, [features, width, height]);

  const interactive = !!onSelect;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Peta 38 provinsi Indonesia">
      {paths.map(({ kode, d }) => (
        <path
          key={kode}
          d={d}
          fill={colorOf(kode)}
          stroke={selected === kode ? "#0c2340" : "#ffffff"}
          strokeWidth={selected === kode ? 2 : 0.6}
          strokeLinejoin="round"
          style={interactive ? { cursor: "pointer" } : undefined}
          onClick={interactive ? () => onSelect?.(kode) : undefined}
          onMouseMove={onHover ? (e) => onHover(kode, e) : undefined}
          onMouseLeave={onHover ? (e) => onHover(null, e) : undefined}
        />
      ))}
    </svg>
  );
}
