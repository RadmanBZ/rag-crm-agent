import type { Stage } from "./types";

export const STAGE_META: Record<Stage, { label: string; color: string; ring: string }> = {
  new: { label: "New", color: "#93c5fd", ring: "from-sky-200 to-brand-300" },
  qualified: { label: "Qualified", color: "#3b82f6", ring: "from-brand-300 to-brand-500" },
  proposal: { label: "Proposal", color: "#1d4ed8", ring: "from-brand-500 to-brand-700" },
  won: { label: "Won", color: "#0d2152", ring: "from-navy-600 to-navy-900" },
  lost: { label: "Lost", color: "#94a3b8", ring: "from-slate-300 to-slate-400" },
};

export function scoreTone(s: number | null) {
  if (s === null) return "gray" as const;
  return s >= 70 ? ("green" as const) : s >= 40 ? ("amber" as const) : ("gray" as const);
}
