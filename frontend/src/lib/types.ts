export type Status = "SUDAH" | "PERNAH" | "BELUM";

export type RegencyStatusText =
  | "Sudah Terbentuk - SK Aktif"
  | "Pernah Terbentuk - SK Tidak Aktif"
  | "Belum Terbentuk";

export interface Province {
  kode: string;
  name: string;
  short_name: string;
  island_group: string;
  fpk_status: Status;
  prov_notes?: string | null;
  prov_chair?: string | null;
  pergub_no: string | null;
  sk_gub_no: string | null;
  sk_ref_link: string | null;
  updated_at: string;
}

export interface Regency {
  id: number;
  province_kode: string;
  name: string;
  fpk_status: RegencyStatusText;
  period_duration: string | null;
  period_start_year: number | null;
  period_end_year: number | null;
  last_sk_no: string | null;
  chairperson_name: string | null;
  doc_archive_ref: string | null;
  deleted_at: string | null;
  updated_at: string;
}

export type Scope = "kab" | "prov" | "gab";

export interface Entity {
  key: string;
  name: string;
  scope: "kab" | "prov";
  provKode: string;
  island: string;
  status: Status;
}
