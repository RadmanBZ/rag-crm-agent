"use client";
import clsx from "clsx";
import { BarChart3, Inbox, KanbanSquare, LayoutDashboard, LayoutGrid, LogOut, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/brand";
import { findNav, NAV } from "@/lib/nav";
import { t, tr } from "@/lib/i18n";

const TABS = [
  { href: "/overview", label: "Home", icon: LayoutDashboard },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/pipeline", label: "Deals", icon: KanbanSquare },
  { href: "/analytics", label: "Stats", icon: BarChart3 },
];

/** Floating bottom tab bar for phones, plus a full-screen launcher for every page. */
export function MobileNav({ queue, onLogout }: { queue: number; onLogout: () => void }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const active = findNav(pathname)?.href;
  return (
    <>
      <nav
        aria-label={t("Primary")}
        className="fixed inset-x-3 bottom-3 z-40 flex h-16 items-center justify-around rounded-[1.4rem] bg-gradient-to-r from-navy-950 via-navy-800 to-navy-600 px-1 shadow-[inset_0_1px_0_rgb(255_255_255/.15),0_20px_40px_-12px_rgb(8_22_58/.7)] lg:hidden"
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      >
        {TABS.map((tx) => {
          const isActive = active === tx.href;
          return (
            <Link key={tx.href} href={tx.href} className="relative flex w-16 flex-col items-center gap-1 py-2" aria-current={isActive ? "page" : undefined}>
              {isActive && (
                <motion.span layoutId="tab-active" className="absolute inset-x-1.5 inset-y-1 rounded-xl bg-white/15 ring-1 ring-white/20"
                  transition={{ type: "spring", stiffness: 500, damping: 38 }} />
              )}
              <span className="relative">
                <tx.icon className={clsx("size-5", isActive ? "text-white" : "text-white/55")} />
                {tx.href === "/inbox" && queue > 0 && (
                  <span className="absolute -end-2 -top-1.5 grid min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[9px] font-bold text-navy-950">{queue}</span>
                )}
              </span>
              <span className={clsx("relative text-[10px] font-semibold", isActive ? "text-white" : "text-white/55")}>{tr(tx.label)}</span>
            </Link>
          );
        })}
        <button onClick={() => setOpen(true)} className="flex w-16 flex-col items-center gap-1 py-2 text-white/55" aria-label={t("All pages")}>
          <LayoutGrid className="size-5" />
          <span className="text-[10px] font-semibold">{t("Menu")}</span>
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-modal
            aria-label={t("All pages")}
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
            className="fixed inset-0 z-50 overflow-y-auto bg-gradient-to-b from-navy-950 via-navy-900 to-navy-700 px-4 pb-28 pt-5 text-white lg:hidden"
          >
            <div aria-hidden className="pointer-events-none absolute -end-20 top-0 size-72 rounded-full bg-brand-500/30 blur-3xl" />
            <div className="relative mb-6 flex items-center justify-between">
              <Logo light />
              <button onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-xl bg-white/10" aria-label={t("Close")}>
                <X className="size-5" />
              </button>
            </div>
            <div className="relative space-y-6">
              {NAV.map((section, si) => (
                <motion.section key={section.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * si, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
                  <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-300">{tr(section.label)}</h3>
                  <div className="grid grid-cols-3 gap-2">
                    {section.items.map((i) => (
                      <Link key={i.href} href={i.href} onClick={() => setOpen(false)}
                        className={clsx("flex flex-col items-center gap-2 rounded-2xl p-3 text-center ring-1 transition",
                          active === i.href ? "bg-brand-500/30 ring-brand-300/40" : "bg-white/[0.06] ring-white/10")}>
                        <span className="icon-chip size-10"><i.icon size={18} /></span>
                        <span className="text-[11px] font-semibold leading-tight">{tr(i.label)}</span>
                      </Link>
                    ))}
                  </div>
                </motion.section>
              ))}
              <button onClick={onLogout} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white/[0.06] py-3 text-sm text-white/70 ring-1 ring-white/10">
                <LogOut size={16} className="rtl:-scale-x-100" /> {t("Log out")}</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
