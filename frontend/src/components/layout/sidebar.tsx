"use client";
import clsx from "clsx";
import { LogOut } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand";
import { NAV } from "@/lib/nav";
import { t, tr } from "@/lib/i18n";

export function Sidebar({
  tenant,
  queue,
  onLogout,
}: {
  tenant?: string;
  queue: number;
  onLogout: () => void;
}) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 p-3 lg:block">
      <div className="relative flex h-full flex-col overflow-hidden rounded-[1.5rem] bg-gradient-to-b from-navy-950 via-navy-900 to-navy-700 p-4 text-white shadow-[inset_0_1px_0_rgb(255_255_255/.1),0_30px_60px_-20px_rgb(8_22_58/.6)]">
        <div aria-hidden className="pointer-events-none absolute -end-24 -top-24 size-64 animate-float-slow rounded-full bg-brand-500/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -start-16 size-56 animate-float rounded-full bg-aqua/20 blur-3xl" />
        <div className="relative px-1.5 pt-1">
          <Logo light />
        </div>
        <div className="relative mt-5 rounded-2xl bg-white/[0.06] p-3 ring-1 ring-white/10">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-300">{t("Workspace")}</p>
          <p className="mt-0.5 truncate text-sm font-bold">{tenant ?? "…"}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-emerald-300">
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400/70" />
              <span className="relative size-2 rounded-full bg-emerald-400" />
            </span>{t("Agent online")}</p>
        </div>
        <nav className="relative mt-4 flex-1 space-y-4 overflow-y-auto pe-1">
          {NAV.map((section) => (
            <div key={section.id}>
              <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/35">
                {tr(section.label)}
              </p>
              <div className="space-y-0.5">
                {section.items.map(({ href, label, icon: Icon }) => {
                  const active = pathname.startsWith(href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={clsx(
                        "relative flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors",
                        active ? "text-white" : "text-white/60 hover:bg-white/[0.06] hover:text-white",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="side-active"
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand-500/90 to-brand-600/40 shadow-[inset_0_1px_0_rgb(255_255_255/.25),0_8px_20px_-8px_rgb(59_130_246/.8)]"
                          transition={{ type: "spring", stiffness: 420, damping: 36 }}
                        />
                      )}
                      <Icon size={17} className="relative" />
                      <span className="relative">{tr(label)}</span>
                      {href === "/inbox" && queue > 0 && (
                        <span className="relative ms-auto rounded-full bg-amber-400 px-1.5 text-[11px] font-bold text-navy-950">
                          {queue}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <button
          onClick={onLogout}
          className="relative mt-3 flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] text-white/55 transition hover:bg-white/[0.06] hover:text-white"
        >
          <LogOut size={17} className="rtl:-scale-x-100" /> {t("Log out")}</button>
      </div>
    </aside>
  );
}
