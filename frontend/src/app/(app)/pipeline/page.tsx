"use client";
import clsx from "clsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GripVertical, KanbanSquare, Trophy, Wallet, Target, Percent } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { Funnel } from "@/components/charts";
import { ContactDrawer } from "@/components/contact-drawer";
import { AnimatedNumber, Rise, Stagger } from "@/components/motion";
import { ScoreRing } from "@/components/score-ring";
import { Card, CardHeader, PageHeader, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { STAGE_META } from "@/lib/crm";
import { omr } from "@/lib/format";
import { type Deal, STAGES, type Stage } from "@/lib/types";
import { t, tr } from "@/lib/i18n";

export default function PipelinePage() {
  const qc = useQueryClient();
  const [openContact, setOpenContact] = useState<string | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const deals = useQuery({ queryKey: ["deals"], queryFn: api.deals });
  const contacts = useQuery({ queryKey: ["contacts"], queryFn: () => api.contacts() });
  const pipe = useQuery({ queryKey: ["pipeline"], queryFn: api.pipeline });
  const byId = useMemo(() => new Map(contacts.data?.map((c) => [c.id, c])), [contacts.data]);

  const move = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: Stage }) => api.updateDeal(id, { stage }),
    onMutate: async ({ id, stage }) => {
      // Optimistic: the card jumps columns immediately.
      await qc.cancelQueries({ queryKey: ["deals"] });
      const prev = qc.getQueryData<Deal[]>(["deals"]);
      qc.setQueryData<Deal[]>(["deals"], (ds) => ds?.map((d) => (d.id === id ? { ...d, stage } : d)));
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(["deals"], ctx.prev),
    onSettled: () => ["deals", "pipeline", "contacts", "analytics"].forEach((k) => qc.invalidateQueries({ queryKey: [k] })),
  });

  const stat = (s: Stage) => pipe.data?.find((p) => p.stage === s);
  const open = (["new", "qualified", "proposal"] as Stage[]).reduce((n, s) => n + Number(stat(s)?.value ?? 0), 0);
  const won = Number(stat("won")?.value ?? 0);
  const closed = (stat("won")?.count ?? 0) + (stat("lost")?.count ?? 0);
  const winRate = closed ? ((stat("won")?.count ?? 0) / closed) * 100 : 0;
  const avgDeal = deals.data?.length ? (deals.data.reduce((n, d) => n + Number(d.value ?? 0), 0) / deals.data.length) : 0;

  return (
    <>
      <PageHeader eyebrow={t("Sales")} title={t("Pipeline")} subtitle={t(
        "Leads the agent captured, moved through your stages. Drag a card to another column, or tap it to open the contact."
      )} />

      <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        {[
          { icon: Wallet, label: t("Open pipeline"), value: open, fmt: (n: number) => `${omr(n)} OMR` },
          { icon: Trophy, label: t("Won"), value: won, fmt: (n: number) => `${omr(n)} OMR` },
          { icon: Percent, label: t("Win rate"), value: winRate, fmt: (n: number) => `${n.toFixed(0)}%` },
          { icon: Target, label: t("Average deal"), value: avgDeal, fmt: (n: number) => `${omr(n)} OMR` },
        ].map((k) => (
          <Rise key={k.label}>
            <Card tilt className="p-4 sm:p-5">
              <span className="icon-chip size-10"><k.icon size={18} /></span>
              <p className="mt-3 text-xs font-semibold text-slate-500">{tr(k.label)}</p>
              {pipe.isPending ? <Skeleton className="mt-1 h-7 w-28" /> : (
                <p className="text-lg font-extrabold tabular-nums text-navy-900 sm:text-2xl"><AnimatedNumber value={k.value} format={k.fmt} /></p>
              )}
            </Card>
          </Rise>
        ))}
      </Stagger>

      <div className="-mx-3 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-3 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
        {STAGES.map((stage, si) => {
          const p = stat(stage);
          const items = deals.data?.filter((d) => d.stage === stage) ?? [];
          return (
            <motion.div key={stage}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + si * 0.06, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              onDragOver={(e) => { e.preventDefault(); setOver(stage); }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => { setOver(null); const id = e.dataTransfer.getData("text/deal"); if (id) move.mutate({ id, stage }); }}
              className={clsx("w-[78vw] max-w-[320px] shrink-0 snap-start rounded-[1.4rem] p-2.5 transition sm:w-[300px] lg:w-auto lg:max-w-none",
                "bg-gradient-to-b from-white/70 to-brand-50/60 ring-1 ring-white shadow-[inset_0_1px_0_#fff,0_10px_30px_-20px_rgb(13_33_82/.5)]",
                over === stage && "ring-2 ring-brand-400")}>
              <div className="mb-2.5 flex items-center justify-between px-1.5 pt-1">
                <span className="flex items-center gap-2 text-sm font-bold text-navy-900">
                  <span className="size-2.5 rounded-full" style={{ background: STAGE_META[stage].color }} />
                  {tr(STAGE_META[stage].label)}
                  <span className="rounded-full bg-white px-1.5 text-[11px] font-semibold text-slate-500 ring-1 ring-brand-100">{p?.count ?? 0}</span>
                </span>
                <span className="text-[11px] font-semibold tabular-nums text-slate-500">{t("{omr} OMR", {
                    omr: omr(p?.value ?? 0)
                  })}</span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-brand-100">
                <motion.div className="h-full rounded-full" style={{ background: STAGE_META[stage].color }}
                  initial={{ width: 0 }} animate={{ width: `${Math.min(100, ((p?.count ?? 0) / Math.max(1, deals.data?.length ?? 1)) * 100 * 2.5)}%` }} transition={{ duration: 1 }} />
              </div>
              <div className="mt-2.5 min-h-40 space-y-2.5">
                {deals.isPending && [0, 1].map((i) => <Skeleton key={i} className="h-24" />)}
                {items.map((d) => {
                  const c = byId.get(d.contact_id);
                  return (
                    <motion.div key={d.id} layout layoutId={d.id} transition={{ type: "spring", stiffness: 380, damping: 32 }}>
                      <div draggable onDragStart={(e) => e.dataTransfer.setData("text/deal", d.id)} onClick={() => setOpenContact(d.contact_id)}
                        className="card-3d is-interactive group cursor-pointer p-3 hover:-translate-y-0.5">
                        <div className="flex items-start gap-2">
                          <GripVertical size={14} className="mt-0.5 shrink-0 text-slate-300 group-hover:text-brand-400" />
                          <p dir="auto" className="line-clamp-2 flex-1 text-[13px] font-medium leading-snug text-navy-900">{tr(d.title)}</p>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-navy-800">{c?.name ?? c?.email ?? c?.phone ?? t("Unknown")}</p>
                            <p className="text-sm font-extrabold tabular-nums text-navy-900">{d.value ? t("{omr} OMR", {
                              omr: omr(d.value)
                            }) : "–"}</p>
                          </div>
                          <ScoreRing score={c?.lead_score ?? null} size={40} />
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
                {!deals.isPending && items.length === 0 && (
                  <div className="grid h-24 place-items-center rounded-2xl border-2 border-dashed border-brand-100 text-xs text-slate-400">{t("Drop a deal here")}</div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      <Card className="mt-5 pb-5">
        <CardHeader icon={KanbanSquare} title={t("Stage funnel")} subtitle={t("Deal count by stage, with value")} />
        <div className="mt-4 px-5">
          {pipe.isPending ? <Skeleton className="h-48" /> : (
            <Funnel steps={STAGES.map((s) => ({ label: STAGE_META[s].label, value: stat(s)?.count ?? 0, sub: `${omr(stat(s)?.value ?? 0)} OMR` }))} />
          )}
        </div>
      </Card>

      <ContactDrawer id={openContact} onClose={() => setOpenContact(null)} />
    </>
  );
}
