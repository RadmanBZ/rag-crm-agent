"use client";
import clsx from "clsx";
import { CornerDownLeft, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ALL_NAV } from "@/lib/nav";
import { t, tr } from "@/lib/i18n";

/** ⌘K launcher over every page. */
export function CommandPalette({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const items = useMemo(
    () => ALL_NAV.filter((i) => `${i.label} ${i.hint} ${tr(i.label)} ${tr(i.hint)}`.toLowerCase().includes(q.toLowerCase())),
    [q],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  function go(href: string) {
    setOpen(false);
    setQ("");
    router.push(href);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] flex items-start justify-center bg-navy-950/40 px-4 pt-[14vh] backdrop-blur-sm"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
          <motion.div role="dialog" aria-label={t("Jump to page")}
            initial={{ opacity: 0, y: -12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="card-3d w-full max-w-lg overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 border-b border-brand-100 px-4">
              <Search size={16} className="text-brand-500" />
              <input autoFocus value={q} placeholder={t("Jump to a page…")}
                onChange={(e) => { setQ(e.target.value); setIdx(0); }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") setIdx((i) => Math.min(items.length - 1, i + 1));
                  if (e.key === "ArrowUp") setIdx((i) => Math.max(0, i - 1));
                  if (e.key === "Enter" && items[idx]) go(items[idx].href);
                }}
                className="h-12 flex-1 bg-transparent text-sm outline-none" />
            </div>
            <ul className="max-h-80 overflow-y-auto p-2">
              {items.map((i, n) => (
                <li key={i.href}>
                  <button onMouseEnter={() => setIdx(n)} onClick={() => go(i.href)}
                    className={clsx("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start", n === idx && "bg-brand-50")}>
                    <span className="icon-chip size-8"><i.icon size={15} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-navy-900">{tr(i.label)}</span>
                      <span className="block truncate text-xs text-slate-500">{tr(i.hint)}</span>
                    </span>
                    {n === idx && <CornerDownLeft size={14} className="text-brand-500" />}
                  </button>
                </li>
              ))}
              {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-400">{t("No match")}</li>}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
