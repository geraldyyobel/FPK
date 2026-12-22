"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/local";
import type { Province, Regency } from "@/lib/types";

interface DataCtx {
  provinces: Province[];
  regencies: Regency[];
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
}

const Ctx = createContext<DataCtx | null>(null);

export function useData() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useData harus dipakai di dalam DataProvider");
  return v;
}

export default function DataProvider({ children }: { children: React.ReactNode }) {
  const localDb = useMemo(() => createClient(), []);
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [regencies, setRegencies] = useState<Regency[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data=await localDb("data");
      setProvinces(data.provinces);
      setRegencies(data.regencies);
    } catch(e) { setError(e instanceof Error?e.message:"Database lokal tidak tersedia."); }
    setLoading(false);
  }, [localDb]);

  useEffect(() => {
    reload();
  }, [reload]);

  return (
    <Ctx.Provider value={{ provinces, regencies, loading, error, reload }}>{children}</Ctx.Provider>
  );
}
