"use client";
import { motion } from "motion/react";
import { t } from "@/lib/i18n";

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <span
      className="relative grid shrink-0 place-items-center rounded-[30%] bg-gradient-to-br from-brand-400 via-brand-600 to-navy-800 shadow-[inset_0_1px_0_rgb(255_255_255/.4),0_2px_0_var(--color-navy-800),0_10px_24px_-8px_rgb(37_99_235/.7)]"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 24 24" width={size * 0.55} height={size * 0.55} fill="none" aria-hidden>
        <path d="M5 19V6.5A1.5 1.5 0 0 1 6.5 5H13a4 4 0 0 1 0 8H9l6 6" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="18.5" cy="6" r="1.8" fill="#7dd3fc" />
      </svg>
    </span>
  );
}

export function Logo({ light = false, sub = "CRM" }: { light?: boolean; sub?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="leading-none">
        <span className={`block text-[17px] font-extrabold tracking-[0.12em] ${light ? "text-white" : "text-navy-900"}`}>{t("RAYZA")}</span>
        <span className={`block text-[10px] font-semibold uppercase tracking-[0.3em] ${light ? "text-brand-300" : "text-brand-600"}`}>
          {sub}
        </span>
      </span>
    </span>
  );
}

/** Full-screen brand loader shown while the session boots. */
export function Splash({ label }: { label?: string }) {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.02 }}
      transition={{ duration: 0.4 }}
      className="fixed inset-0 z-[80] grid place-items-center overflow-hidden bg-gradient-to-br from-navy-950 via-navy-800 to-navy-600"
    >
      <div aria-hidden className="absolute size-[70vmax] animate-float rounded-full opacity-70 blur-3xl"
        style={{ background: "radial-gradient(circle at 30% 30%, rgb(96 165 250 / .45), transparent 60%), radial-gradient(circle at 70% 70%, rgb(34 211 238 / .25), transparent 60%)" }} />
      <div className="relative flex flex-col items-center gap-6" role="status" aria-live="polite">
        <div className="relative size-24">
          <span className="absolute inset-3 animate-pulse-ring rounded-full bg-brand-400/40" />
          <svg viewBox="0 0 96 96" className="absolute inset-0 animate-spin-slow">
            <defs>
              <linearGradient id="sp" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#7dd3fc" />
                <stop offset="1" stopColor="#7dd3fc" stopOpacity="0" />
              </linearGradient>
            </defs>
            <circle cx="48" cy="48" r="45" fill="none" stroke="rgb(255 255 255 / .08)" strokeWidth="2" />
            <circle cx="48" cy="48" r="45" fill="none" stroke="url(#sp)" strokeWidth="3" strokeLinecap="round" strokeDasharray="140 400" />
          </svg>
          <motion.div className="absolute inset-[22px] grid place-items-center"
            initial={{ scale: 0.6, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 14 }}>
            <LogoMark size={52} />
          </motion.div>
        </div>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6 }} className="text-center">
          <p className="text-xl font-extrabold tracking-[0.3em] text-white">{t("RAYZA")}</p>
          <p className="mt-1.5 text-[11px] uppercase tracking-[0.25em] text-brand-300">{label ?? t("Loading your workspace")}</p>
        </motion.div>
      </div>
    </motion.div>
  );
}

export function Spinner({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} animate-spin`} aria-hidden>
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" />
      <path d="M21.5 12a9.5 9.5 0 0 0-9.5-9.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Three bouncing dots, for "agent is typing". */
export function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1">
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="size-1.5 rounded-full bg-brand-500"
          animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />
      ))}
    </span>
  );
}
