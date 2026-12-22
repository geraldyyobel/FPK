import type { RegencyStatusText, Status } from "./types";

export const ISLAND_ORDER = [
  "SUMATERA",
  "JAWA",
  "BALI",
  "NTB, NTT",
  "KALIMANTAN",
  "SULAWESI",
  "MALUKU",
  "PAPUA",
] as const;

export const STATUS_LABEL: Record<Status, string> = {
  SUDAH: "Sudah Terbentuk (SK Aktif)",
  PERNAH: "Pernah Terbentuk (SK Tidak Aktif)",
  BELUM: "Belum Dibentuk",
};

export const STATUS_COLOR: Record<Status, string> = {
  SUDAH: "#16a34a",
  PERNAH: "#eab308",
  BELUM: "#dc2626",
};

export const REGENCY_STATUS_TO_STATUS: Record<RegencyStatusText, Status> = {
  "Sudah Terbentuk - SK Aktif": "SUDAH",
  "Pernah Terbentuk - SK Tidak Aktif": "PERNAH",
  "Belum Terbentuk": "BELUM",
};

export const NAVY = "#0c2340";
export const TAHUN_LAPORAN = 2026;

/** Baseline untuk lencana delta pada infografis: data awal hasil impor (15 Desember 2026). */
export const BASELINE = {
  label: "data awal 15 Desember 2026",
  gabungan: { SUDAH: 146, PERNAH: 277, BELUM: 129 } as Record<Status, number>,
};
