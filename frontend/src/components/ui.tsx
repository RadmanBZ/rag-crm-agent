"use client";
import clsx from "clsx";
import { motion } from "motion/react";
import { Tilt } from "./tilt";
import { t, tr } from "@/lib/i18n";

export const cn = clsx;

/** Raised 3D card. `tilt` adds a pointer-driven perspective tilt with a moving glare. */
export function Card({
  className,
  tilt = false,
  interactive = false,
  navy = false,
  children,
  ...p
}: React.HTMLAttributes<HTMLDivElement> & { tilt?: boolean; interactive?: boolean; navy?: boolean }) {
  const cls = clsx(navy ? "card-navy" : "card-3d", (interactive || tilt) && "is-interactive", className);
  if (tilt)
    return (
      <Tilt className={cls} {...p}>
        {children}
      </Tilt>
    );
  return (
    <div className={cls} {...p}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  icon: Icon,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ComponentType<{ size?: number; className?: string }>;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-5 pt-5", className)}>
      <div className="flex min-w-0 max-w-full items-center gap-3">
        {Icon && (
          <span className="icon-chip size-9 shrink-0">
            <Icon size={16} />
          </span>
        )}
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-bold tracking-tight text-navy-900">{title}</h3>
          {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "light";
  size?: "sm" | "md" | "lg";
};

export function Button({ variant = "primary", size = "md", className, ...p }: ButtonProps) {
  return (
    <button
      className={clsx(
        "inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-semibold transition-all duration-200",
        "active:translate-y-px disabled:pointer-events-none disabled:opacity-50",
        size === "sm" && "h-8 px-3 text-xs",
        size === "md" && "h-10 px-4 text-sm",
        size === "lg" && "h-12 px-6 text-[15px]",
        variant === "primary" &&
          "bg-gradient-to-b from-brand-500 to-navy-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/.3),0_2px_0_var(--color-navy-700),0_10px_24px_-10px_rgb(37_99_235/.8)] hover:brightness-110",
        variant === "secondary" &&
          "border border-brand-100 bg-white text-navy-800 shadow-[0_2px_0_var(--color-brand-100),0_6px_16px_-10px_rgb(13_33_82/.3)] hover:border-brand-200 hover:bg-brand-50",
        variant === "ghost" && "text-slate-600 hover:bg-brand-50 hover:text-navy-800",
        variant === "danger" && "text-rose-600 hover:bg-rose-50",
        variant === "light" && "bg-white/15 text-white ring-1 ring-white/25 backdrop-blur hover:bg-white/25",
        className,
      )}
      {...p}
    />
  );
}

export function Input({ className, ...p }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={clsx(
        "h-11 w-full rounded-xl border border-brand-100 bg-white/90 px-3.5 text-sm text-navy-900 outline-none transition",
        "shadow-[inset_0_2px_4px_rgb(13_33_82/.05)] placeholder:text-slate-400",
        "focus:border-brand-400 focus:ring-4 focus:ring-brand-100",
        className,
      )}
      {...p}
    />
  );
}

const BADGE = {
  gray: "bg-slate-100 text-slate-600 ring-slate-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  brand: "bg-brand-50 text-brand-700 ring-brand-200",
  navy: "bg-navy-800 text-white ring-navy-700",
} as const;
export type Tone = keyof typeof BADGE;

export function Badge({
  tone = "gray",
  dot,
  children,
  className,
}: {
  tone?: Tone;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
        BADGE[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  eyebrow?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="mb-6 flex flex-wrap items-end justify-between gap-3"
    >
      <div>
        {eyebrow && (
          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-600">{eyebrow}</p>
        )}
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </motion.div>
  );
}

export function Empty({ children, icon: Icon }: { children: React.ReactNode; icon?: React.ComponentType<{ size?: number }> }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center text-sm text-slate-400">
      {Icon && (
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-400">
          <Icon size={22} />
        </span>
      )}
      {children}
    </div>
  );
}

export function ErrorText({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
      {error instanceof Error ? tr(error.message) : t("Something went wrong")}
    </p>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("skeleton", className)} />;
}

/** Segmented control with a sliding active pill. */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  id,
  className,
}: {
  value: T;
  options: { value: T; label: React.ReactNode }[];
  onChange: (v: T) => void;
  id: string;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        "inline-flex rounded-xl bg-brand-100/60 p-1 shadow-[inset_0_1px_3px_rgb(13_33_82/.12)]",
        className,
      )}
    >
      {options.map((o) => (
        <button
          key={String(o.value)}
          onClick={() => onChange(o.value)}
          className={clsx(
            "relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
            value === o.value ? "text-navy-900" : "text-slate-500 hover:text-navy-700",
          )}
        >
          {value === o.value && (
            <motion.span
              layoutId={`seg-${id}`}
              className="absolute inset-0 rounded-lg bg-white shadow-[0_1px_0_var(--color-brand-200),0_4px_10px_-4px_rgb(13_33_82/.3)]"
              transition={{ type: "spring", stiffness: 500, damping: 38 }}
            />
          )}
          <span className="relative">{tr(o.label)}</span>
        </button>
      ))}
    </div>
  );
}

/** Delta pill: green when the change is good (direction-aware). */
export function Delta({ value, goodWhenUp = true, suffix = "%" }: { value: number | null; goodWhenUp?: boolean; suffix?: string }) {
  if (value === null || !Number.isFinite(value)) return <span className="text-[11px] text-slate-400">{t("no prior data")}</span>;
  if (Math.abs(value) < 0.05)
    return <span className="inline-flex rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-500">= 0{suffix}</span>;
  const up = value >= 0;
  const good = up === goodWhenUp;
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] font-bold",
        good ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600",
      )}
    >
      {up ? "▲" : "▼"} {Math.abs(value).toFixed(Math.abs(value) < 10 ? 1 : 0)}
      {suffix}
    </span>
  );
}
