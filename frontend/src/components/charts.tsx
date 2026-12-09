"use client";

import { motion } from "motion/react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dateLocale, t, tr } from "@/lib/i18n";

/** Categorical order (validated for CVD separation on white). Assigned in order, never cycled. */
export const SERIES = ["#2563eb", "#0891b2", "#f59e0b", "#7c3aed", "#db2777"] as const;
export const NAVY = "#0d2152";
const AXIS = { fontSize: 11, fill: "#64748b" };
const GRID = "#e2ebf9";

type Row = Record<string, string | number | null>;

function Tip({
  active,
  payload,
  label,
  fmt,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number | string; color?: string; dataKey?: string }[];
  label?: string | number;
  fmt?: (l: string | number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-xl px-3 py-2 text-xs shadow-[0_12px_30px_-10px_rgb(13_33_82/.35)]">
      {label !== undefined && <p className="mb-1 font-semibold text-navy-900">{fmt ? fmt(label) : label}</p>}
      {payload.map((p) => (
        <p key={String(p.dataKey ?? p.name)} className="flex items-center gap-2 text-slate-600">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          {p.name}
          <span className="ms-auto ps-3 font-bold tabular-nums text-navy-900">
            {typeof p.value === "number" ? p.value.toLocaleString("en-US") : p.value}
          </span>
        </p>
      ))}
    </div>
  );
}

export const shortDay = (d: string | number) =>
  new Date(String(d) + "T00:00:00").toLocaleDateString(dateLocale(), { day: "numeric", month: "short" });

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-[4px]" style={{ background: i.color }} />
          {tr(i.label)}
        </span>
      ))}
    </div>
  );
}

/** Stacked area over time with a crosshair tooltip. */
export function TrendArea({
  data,
  x,
  series,
  height = 260,
  stacked = true,
}: {
  data: Row[];
  x: string;
  series: { key: string; label: string; color: string }[];
  height?: number;
  stacked?: boolean;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey={x} tick={AXIS} tickLine={false} axisLine={false} tickFormatter={shortDay} minTickGap={24} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip content={<Tip fmt={shortDay} />} cursor={{ stroke: "#93c5fd", strokeWidth: 1.5 }} />
        {series.map((s) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={tr(s.label)}
            stackId={stacked ? "1" : undefined}
            stroke={s.color}
            strokeWidth={2}
            fill={`url(#g-${s.key})`}
            activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }}
            animationDuration={1200}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function TrendLine({
  data,
  x,
  y,
  label,
  color = SERIES[0],
  height = 220,
  unit = "",
}: {
  data: Row[];
  x: string;
  y: string;
  label: string;
  color?: string;
  height?: number;
  unit?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey={x} tick={AXIS} tickLine={false} axisLine={false} tickFormatter={shortDay} minTickGap={24} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} unit={unit} />
        <Tooltip content={<Tip fmt={shortDay} />} cursor={{ stroke: "#93c5fd", strokeWidth: 1.5 }} />
        <Line
          type="monotone"
          dataKey={y}
          name={label}
          stroke={color}
          strokeWidth={2}
          dot={false}
          connectNulls
          activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }}
          animationDuration={1200}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Tiny trend line for stat tiles (no axes, no tooltip: the tile carries the number). */
export function Sparkline({ values, color = SERIES[0], height = 40 }: { values: number[]; color?: string; height?: number }) {
  const data = values.map((v, i) => ({ i, v }));
  const id = `sp-${color.slice(1)}`;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.3} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#${id})`} isAnimationActive animationDuration={1400} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function Bars({
  data,
  x,
  y,
  label,
  color = SERIES[0],
  height = 220,
  horizontal = false,
  colors,
}: {
  data: Row[];
  x: string;
  y: string;
  label: string;
  color?: string;
  height?: number;
  horizontal?: boolean;
  colors?: string[];
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout={horizontal ? "vertical" : "horizontal"}
        margin={{ top: 8, right: 12, left: horizontal ? 8 : -18, bottom: 0 }}
        barCategoryGap="28%"
      >
        <CartesianGrid stroke={GRID} vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
            <YAxis type="category" dataKey={x} tick={AXIS} tickLine={false} axisLine={false} width={120} />
          </>
        ) : (
          <>
            <XAxis dataKey={x} tick={AXIS} tickLine={false} axisLine={false} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
          </>
        )}
        <Tooltip content={<Tip />} cursor={{ fill: "rgb(191 219 254 / .35)" }} />
        <Bar dataKey={y} name={label} fill={color} radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]} animationDuration={1100}>
          {colors && data.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Donut with the total (or a hovered slice) in the middle. */
export function Donut({
  data,
  height = 200,
  centerLabel = "total",
}: {
  data: { label: string; value: number; color: string }[];
  height?: number;
  centerLabel?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const total = data.reduce((n, d) => n + d.value, 0);
  const shown = hover === null ? null : data[hover];
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            innerRadius="68%"
            outerRadius="92%"
            paddingAngle={2}
            cornerRadius={6}
            stroke="#fff"
            strokeWidth={2}
            onMouseEnter={(_, i) => setHover(i)}
            onMouseLeave={() => setHover(null)}
            animationDuration={1100}
          >
            {data.map((d, i) => (
              <Cell key={d.label} fill={d.color} opacity={hover === null || hover === i ? 1 : 0.45} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-2xl font-extrabold tabular-nums text-navy-900">
            {shown ? shown.value.toLocaleString("en-US") : total.toLocaleString("en-US")}
          </p>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            {shown ? tr(shown.label) : centerLabel}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Radial progress ring for a single rate (0..1). */
export function Ring({
  value,
  size = 120,
  stroke = 12,
  color = SERIES[0],
  track = "#e2ebf9",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const id = `ring-${color.replace(/[^a-z0-9]/gi, "")}-${size}`;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="100%" stopColor={color} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, value))) }}
          transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Day-of-week x hour heatmap (sequential: one hue, light to dark). */
export function Heatmap({ cells }: { cells: { dow: number; hour: number; count: number }[] }) {
  const grid = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
  cells.forEach((c) => (grid[c.dow][c.hour] = c.count));
  const max = Math.max(1, ...cells.map((c) => c.count));
  const [tip, setTip] = useState<string | null>(null);
  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <div className="grid min-w-[560px] grid-cols-[36px_repeat(24,1fr)] gap-[3px]">
          <span />
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h} className="text-center text-[9px] text-slate-400">
              {h % 3 === 0 ? h : ""}
            </span>
          ))}
          {grid.map((row, d) => (
            <div key={d} className="contents">
              <span className="self-center text-[10px] font-medium text-slate-500">{tr(DOW[d])}</span>
              {row.map((v, h) => {
                const tx = v / max;
                return (
                  <motion.span
                    key={h}
                    initial={{ opacity: 0, scale: 0.4 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: (d * 24 + h) * 0.002, duration: 0.3 }}
                    onMouseEnter={() => setTip(t("{day} {hour}:00 · {count} messages", { day: tr(DOW[d]), hour: String(h).padStart(2, "0"), count: v }))}
                    onMouseLeave={() => setTip(null)}
                    className="aspect-square rounded-[4px] ring-1 ring-white/60"
                    style={{
                      background: v === 0 ? "#eef4fd" : `color-mix(in oklab, #1d4ed8 ${Math.round(18 + tx * 82)}%, #dbeafe)`,
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
        <span>{tip ?? t("Hover a cell for details")}</span>
        <span className="flex items-center gap-1">{t("less")}{[0.1, 0.35, 0.6, 0.85, 1].map((tx) => (
            <span key={tx} className="size-3 rounded-[3px]" style={{ background: `color-mix(in oklab, #1d4ed8 ${Math.round(18 + tx * 82)}%, #dbeafe)` }} />
          ))}{t("more")}</span>
      </div>
    </div>
  );
}

/** Funnel as stacked, narrowing 3D slabs. */
export function Funnel({ steps }: { steps: { label: string; value: number; sub?: string }[] }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <div className="space-y-2">
      {steps.map((s, i) => (
        <div key={s.label} className="flex items-center gap-3">
          <span className="w-20 shrink-0 text-xs font-semibold capitalize text-slate-600">{tr(s.label)}</span>
          <div className="relative h-9 flex-1">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(6, (s.value / max) * 100)}%` }}
              transition={{ delay: i * 0.08, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="flex h-full items-center justify-end rounded-lg px-2.5 text-xs font-bold text-white shadow-[inset_0_1px_0_rgb(255_255_255/.35),0_2px_0_var(--color-navy-800),0_8px_16px_-8px_rgb(37_99_235/.7)]"
              style={{
                background: `linear-gradient(90deg, ${NAVY}, color-mix(in oklab, #2563eb ${100 - i * 12}%, #7dd3fc))`,
              }}
            >
              {s.value.toLocaleString("en-US")}
            </motion.div>
          </div>
          {s.sub && <span className="w-24 shrink-0 text-end text-xs tabular-nums text-slate-500">{tr(s.sub)}</span>}
        </div>
      ))}
    </div>
  );
}

/** Horizontal meter list: label, value, bar. Good for top-N with direct labels. */
export function MeterList({ items, color = SERIES[0] }: { items: { label: string; value: number; hint?: string }[]; color?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((it, i) => (
        <li key={it.label}>
          <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
            <span className="truncate font-medium text-navy-800">{tr(it.label)}</span>
            <span className="shrink-0 tabular-nums text-slate-500">
              {it.hint ?? it.value.toLocaleString("en-US")}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-brand-50">
            <motion.div
              className="h-full rounded-full"
              style={{ background: `linear-gradient(90deg, #7dd3fc, ${color})` }}
              initial={{ width: 0 }}
              animate={{ width: `${(it.value / max) * 100}%` }}
              transition={{ delay: i * 0.06, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
