"use client";
import { Bell, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "@/components/brand";
import { findNav } from "@/lib/nav";
import { t, tr } from "@/lib/i18n";
import { LangSwitch } from "@/components/lang-switch";

export function Topbar({ tenant, queue, onSearch }: { tenant?: string; queue: number; onSearch: () => void }) {
  const pathname = usePathname();
  const nav = findNav(pathname);
  const initials = (tenant ?? "R")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
  return (
    <header className="sticky top-0 z-30 bg-gradient-to-b from-[#eef5ff] via-[#eef5ff]/85 to-transparent px-3 pb-2 pt-3 lg:px-6">
      <div className="glass flex h-14 items-center gap-3 rounded-2xl px-3 shadow-[0_10px_30px_-18px_rgb(13_33_82/.45)] lg:px-4">
        <Link href="/overview" className="lg:hidden" aria-label={t("RAYZA home")}>
          <LogoMark size={32} />
        </Link>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-navy-900">{nav ? tr(nav.label) : t("RAYZA")}</p>
          <p className="hidden truncate text-[11px] text-slate-500 sm:block">{tr(nav?.hint)}</p>
        </div>
        <button
          onClick={onSearch}
          className="ms-auto flex h-9 items-center gap-2 rounded-xl border border-brand-100 bg-white/80 px-3 text-xs text-slate-400 transition hover:border-brand-200 sm:w-64"
          aria-label={t("Search")}
        >
          <Search size={15} className="text-brand-500" />
          <span className="hidden sm:inline">{t("Jump to…")}</span>
          <kbd className="ms-auto hidden rounded-md bg-brand-50 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-brand-700 sm:inline">
            ⌘K
          </kbd>
        </button>
        <LangSwitch />
        <Link
          href="/inbox"
          className="relative grid size-9 place-items-center rounded-xl border border-brand-100 bg-white/80 text-navy-700 transition hover:border-brand-200"
          aria-label={t("Inbox queue")}
        >
          <Bell size={16} />
          {queue > 0 && (
            <span className="absolute -end-1 -top-1 grid min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-navy-950 ring-2 ring-white">
              {queue}
            </span>
          )}
        </Link>
        <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-navy-700 to-brand-500 text-xs font-bold text-white shadow-[0_2px_0_var(--color-navy-800)]">
          {initials}
        </span>
      </div>
    </header>
  );
}
