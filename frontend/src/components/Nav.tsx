"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, Database, History, LogOut, Map, Plus, Presentation, type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { createClient } from "@/lib/local";
import QuickEdit from "@/components/QuickEdit";

interface Item {
  href: string;
  label: string;
  icon: LucideIcon;
  ready: boolean; // false = halaman belum dibuat (tahap berikutnya)
}

const ITEMS: Item[] = [
  { href: "/", label: "Overview", icon: BarChart3, ready: true },
  { href: "/master", label: "Master", icon: Database, ready: true },
  { href: "/peta", label: "Peta", icon: Map, ready: true },
  { href: "/infografis", label: "Infografis", icon: Presentation, ready: true },
  { href: "/riwayat", label: "Riwayat", icon: History, ready: true },
];

function useSignOut() {

  return async () => {
    await createClient()("logout");
    window.location.replace("/login/");

  };
}

function NavButton({ item, active }: { item: Item; active: boolean }) {
  const Icon = item.icon;
  const base = "flex w-full flex-col items-center gap-[3px] rounded-xl px-1 py-2 text-[10px] font-semibold";
  if (!item.ready) {
    return (
      <span title="Tersedia pada tahap berikutnya" className={`${base} cursor-not-allowed text-slate-300`}>
        <Icon className="h-5 w-5" />
        {item.label}
      </span>
    );
  }
  return (
    <Link
      href={item.href}
      className={`${base} transition ${active ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-100"}`}
    >
      <Icon className="h-5 w-5" />
      {item.label}
    </Link>
  );
}

export default function Nav() {
  const pathname = usePathname();
  const signOut = useSignOut();
  const [quick, setQuick] = useState(false);

  return (
    <>
      {quick && <QuickEdit onClose={() => setQuick(false)} />}
      {/* Desktop: sidebar ikon ramping */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-[76px] flex-col items-center gap-1 border-r border-slate-200 bg-white px-2 py-4 md:flex">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-navy text-[11px] font-black text-white">
          FPK
        </div>
        {ITEMS.map((i) => (
          <NavButton key={i.href} item={i} active={pathname === i.href} />
        ))}
        <div className="mt-auto w-full space-y-1">
          <button onClick={() => setQuick(true)} title="Ubah data cepat" className="flex w-full flex-col items-center gap-[3px] rounded-xl py-2 text-[10px] font-semibold text-slate-500 hover:bg-blue-50 hover:text-blue-700">
            <Plus className="h-5 w-5" />
            Cepat
          </button>
          <button onClick={signOut} className="flex w-full flex-col items-center gap-[3px] rounded-xl py-2 text-[10px] font-semibold text-slate-500 hover:bg-red-50 hover:text-red-700">
            <LogOut className="h-5 w-5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* HP: navigasi bawah */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white px-1 pb-[env(safe-area-inset-bottom)] md:hidden">
        {ITEMS.slice(0, 2).map((i) => (
          <NavButton key={i.href} item={i} active={pathname === i.href} />
        ))}
        <button onClick={() => setQuick(true)} aria-label="Ubah data cepat" className="mx-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy text-white shadow">
          <Plus className="h-5 w-5" />
        </button>
        {ITEMS.slice(2).map((i) => (
          <NavButton key={i.href} item={i} active={pathname === i.href} />
        ))}
        <button onClick={signOut} className="flex w-full flex-col items-center gap-[3px] rounded-xl px-1 py-2 text-[10px] font-semibold text-slate-500">
          <LogOut className="h-5 w-5" />
          Keluar
        </button>
      </nav>
    </>
  );
}
