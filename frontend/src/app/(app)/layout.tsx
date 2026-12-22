import DataProvider from "@/components/DataProvider";
import Nav from "@/components/Nav";
import { TAHUN_LAPORAN } from "@/lib/constants";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <DataProvider>
      <Nav />
      <div className="md:pl-[76px]">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur">
          <div>
            <h1 className="text-sm font-extrabold text-navy">Database Forum Pembauran Kebangsaan</h1>
            <p className="text-[11px] text-slate-500">Subdirektorat Pembauran dan Sejarah Kebangsaan</p>
          </div>
          <span className="rounded-full bg-navy px-3 py-1 text-[11px] font-bold tracking-wide text-white">
            TAHUN {TAHUN_LAPORAN}
          </span>
        </header>
        <main className="mx-auto max-w-7xl space-y-4 p-4 pb-28 md:pb-8">{children}</main>
      </div>
    </DataProvider>
  );
}
