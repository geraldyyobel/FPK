"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { loadGeoFromFile, loadProvinceGeo, matchFeatures, type GeoResult } from "@/lib/geo";
import type { Province } from "@/lib/types";

export function useProvinceGeo(provinces: Province[]) {
  const [geo, setGeo] = useState<GeoResult | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (force = false) => {
    setLoading(true);
    const { result, errors: errs } = await loadProvinceGeo(force);
    setGeo(result ?? null);
    setErrors(errs);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const loadFile = useCallback(async (file: File) => {
    try {
      setGeo(await loadGeoFromFile(file));
      setErrors([]);
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "File peta tidak valid.";
    }
  }, []);

  const match = useMemo(() => (geo && provinces.length ? matchFeatures(geo.fc, provinces) : null), [geo, provinces]);
  return { geo, match, errors, loading, reload: () => load(true), loadFile };
}
