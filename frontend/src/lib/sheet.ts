import readXlsxFile from "read-excel-file";
import { parseCsv } from "./csv";

/** Membaca file .xlsx / .csv menjadi daftar baris objek (kunci = judul kolom). Proses 100% di peramban. */
export async function readTable(file: File): Promise<Record<string, string>[]> {
  let grid: string[][];
  if (/\.csv$/i.test(file.name)) {
    grid = parseCsv(await file.text());
  } else if (/\.xlsx$/i.test(file.name)) {
    const raw = await readXlsxFile(file);
    grid = raw.map((r) =>
      r.map((c) => (c === null || c === undefined ? "" : c instanceof Date ? String(c.getFullYear()) : String(c)))
    );
  } else {
    throw new Error("Format file harus .xlsx atau .csv");
  }
  const headerIdx = grid.findIndex((r) => r.some((c) => c.trim() !== ""));
  if (headerIdx < 0) throw new Error("File kosong.");
  const headers = grid[headerIdx].map((h) => h.trim());
  return grid
    .slice(headerIdx + 1)
    .filter((r) => r.some((c) => c.trim() !== ""))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()])));
}
