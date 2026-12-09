"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, MessagesSquare, Phone, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { api } from "@/lib/api";
import { STAGE_META } from "@/lib/crm";
import { omr } from "@/lib/format";
import { STAGES, type Stage } from "@/lib/types";
import { Spinner } from "./brand";
import { ScoreRing } from "./score-ring";
import { Button, Skeleton } from "./ui";
import { t, tr } from "@/lib/i18n";

/** Right-hand sheet on laptop, bottom sheet on phones. */
export function ContactDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const qc = useQueryClient();
  const detail = useQuery({ queryKey: ["contact", id], queryFn: () => api.contact(id!), enabled: !!id });
  const invalidate = () =>
    ["deals", "pipeline", "contacts", "contact", "analytics"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const score = useMutation({ mutationFn: api.scoreContact, onSettled: invalidate });
  const move = useMutation({
    mutationFn: ({ deal, stage }: { deal: string; stage: Stage }) => api.updateDeal(deal, { stage }),
    onSettled: invalidate,
  });
  const d = detail.data;

  if (typeof document === "undefined") return null;
  // Portalled to <body>: the animated <main> creates a containing block for fixed children.
  return createPortal(
    <AnimatePresence>
      {id && (
        <motion.div className="fixed inset-0 z-[60] flex items-end justify-end bg-navy-950/30 backdrop-blur-[2px] sm:items-stretch"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.aside
            initial={{ x: 40, y: 0, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88dvh] w-full overflow-y-auto rounded-t-[1.75rem] bg-gradient-to-b from-white to-brand-50 shadow-2xl sm:m-3 sm:max-h-none sm:max-w-md sm:rounded-[1.5rem]"
          >
            <div className="card-navy rounded-b-none p-6 sm:rounded-b-none">
              <div className="relative flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-300">{t("Contact")}</p>
                  {d ? <h2 dir="auto" className="mt-1 truncate text-xl font-extrabold">{d.name ?? d.email ?? d.phone ?? t("Unknown")}</h2> : <Skeleton className="mt-1 h-7 w-40 bg-white/20" />}
                  <div className="mt-2 space-y-1 text-xs text-white/70">
                    {d?.email && <p className="flex items-center gap-1.5"><Mail size={12} /> {d.email}</p>}
                    {d?.phone && <p className="flex items-center gap-1.5"><Phone size={12} /> {d.phone}</p>}
                  </div>
                </div>
                <button onClick={onClose} aria-label={t("Close")} className="grid size-9 place-items-center rounded-xl bg-white/10 hover:bg-white/20"><X size={18} /></button>
              </div>
            </div>
            <div className="space-y-4 p-5">
              <div className="card-3d flex items-center gap-4 p-4">
                <ScoreRing score={d?.lead_score ?? null} size={84} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-navy-900">{t("AI lead score")}</p>
                  {d?.summary && <p dir="auto" className="mt-1 line-clamp-3 text-xs text-slate-600">{d.summary}</p>}
                  {d?.next_action && <p className="mt-1.5 text-xs text-navy-700"><b>{t("Next step:")}</b> {d.next_action}</p>}
                  <Button size="sm" variant="secondary" className="mt-2.5" disabled={score.isPending} onClick={() => score.mutate(id)}>
                    {score.isPending ? <Spinner className="size-3.5" /> : <Sparkles size={13} />} {score.isPending ? t("Scoring…") : t("Re-score with AI")}
                  </Button>
                </div>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-bold text-navy-900">{t("Deals")}</h3>
                <div className="space-y-2">
                  {detail.isPending && <Skeleton className="h-16" />}
                  {d?.deals.map((deal) => (
                    <div key={deal.id} className="card-3d p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p dir="auto" className="line-clamp-2 text-sm font-medium text-navy-900">{tr(deal.title)}</p>
                        <span className="shrink-0 text-sm font-extrabold tabular-nums text-navy-800">{omr(deal.value)} <span className="text-[10px] font-semibold text-slate-400">{t("OMR")}</span></span>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {STAGES.map((s) => (
                          <button key={s} onClick={() => move.mutate({ deal: deal.id, stage: s })}
                            className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${deal.stage === s ? "text-white shadow-[0_2px_0_var(--color-navy-900)]" : "bg-brand-50 text-slate-600 hover:bg-brand-100"}`}
                            style={deal.stage === s ? { background: STAGE_META[s].color } : undefined}>
                            {tr(STAGE_META[s].label)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <Link href="/inbox" className="flex items-center gap-2 rounded-2xl bg-brand-50 p-3 text-xs font-semibold text-navy-700 ring-1 ring-brand-100">
                <MessagesSquare size={14} className="text-brand-500" />
                {t("{length} linked conversation(s)", {
                  length: d?.conversation_ids.length ?? 0
                })}</Link>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
