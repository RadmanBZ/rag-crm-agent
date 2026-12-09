import { ltr, t, tr } from "./i18n";

export const pct = (v: number | null | undefined, d = 0) =>
  v === null || v === undefined ? "–" : ltr(`${(v * 100).toFixed(d)}%`);

export const omr = (v: string | number | null | undefined) =>
  v === null || v === undefined ? "–" : `${Number(v).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

/** Percentage change, or null when there is no baseline. */
export const change = (now: number | null, before: number | null) =>
  now === null || before === null || before === 0 ? null : ((now - before) / before) * 100;

/** Change in percentage points for rates. */
export const pointChange = (now: number | null, before: number | null) =>
  now === null || before === null ? null : (now - before) * 100;

export function timeAgo(iso: string | null): string {
  if (!iso) return "";
  const s = Math.max(0, (Date.now() - new Date(iso + (/[Zz]|[+-]\d\d:?\d\d$/.test(iso) ? "" : "Z")).getTime()) / 1000);
  if (s < 60) return t("now");
  if (s < 3600) return t("{n}m", { n: Math.floor(s / 60) });
  if (s < 86400) return t("{n}h", { n: Math.floor(s / 3600) });
  return t("{n}d", { n: Math.floor(s / 86400) });
}

export const LANG_NAME: Record<string, string> = { en: "English", ar: "Arabic", fa: "Persian", unknown: "Other" };

/** Display name of a detected language code, in the active UI language. */
export const langName = (code: string) => tr(LANG_NAME[code] ?? code);

export function initials(name: string | null | undefined) {
  if (!name) return "?";
  return name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

export function greeting() {
  const h = new Date().getHours();
  return h < 12 ? t("Good morning") : h < 18 ? t("Good afternoon") : t("Good evening");
}
