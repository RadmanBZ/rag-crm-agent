"use client";
import { Code2, Info } from "lucide-react";
import { IS_DEMO } from "@/lib/demo";
import { t } from "@/lib/i18n";

/** Shown only in the static GitHub Pages build: says plainly that data is a recorded, read-only snapshot. */
export function DemoBanner() {
  if (!IS_DEMO) return null;
  return (
    <div className="flex items-center justify-center gap-2 bg-navy-900 px-4 py-1.5 text-center text-xs text-white/75">
      <Info size={14} className="shrink-0 text-sky-glow" />
      <span>
        <b className="font-semibold text-white">{t("Live demo")}</b> {t("· read-only snapshot of the real API")}<span className="hidden md:inline"> {t("· agent replies to the sample questions are recorded runs")}</span>
      </span>
      <a href="https://github.com/RadmanBZ/rag-crm-agent" target="_blank" rel="noreferrer" className="ms-1 hidden items-center gap-1 font-semibold text-white hover:underline sm:inline-flex">
        <Code2 size={14} /> {t("Source")}</a>
    </div>
  );
}
