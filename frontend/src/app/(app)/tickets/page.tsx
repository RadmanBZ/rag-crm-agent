"use client";
import clsx from "clsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock, Inbox, RotateCcw, TicketCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Donut, Legend, SERIES } from "@/components/charts";
import { AnimatedNumber, Rise, Stagger } from "@/components/motion";
import { Badge, Button, Card, CardHeader, Empty, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { t, tr } from "@/lib/i18n";

const PRIORITY = {
  high: { tone: "red" as const, color: "#e11d48", rail: "from-rose-400 to-rose-600" },
  normal: { tone: "amber" as const, color: SERIES[2], rail: "from-amber-300 to-amber-500" },
  low: { tone: "gray" as const, color: "#94a3b8", rail: "from-slate-300 to-slate-400" },
};

export default function TicketsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"open" | "resolved">("open");
  const all = useQuery({ queryKey: ["tickets", "all"], queryFn: () => api.tickets() });
  const list = all.data?.filter((tx) => tx.status === tab) ?? [];
  const refresh = () => ["tickets", "analytics"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const resolve = useMutation({ mutationFn: api.resolveTicket, onSettled: refresh });
  const reopen = useMutation({ mutationFn: api.reopenTicket, onSettled: refresh });

  const open = all.data?.filter((tx) => tx.status === "open") ?? [];
  const resolved = all.data?.filter((tx) => tx.status === "resolved") ?? [];
  const rate = all.data?.length ? (resolved.length / all.data.length) * 100 : 0;
  const pri = (["high", "normal", "low"] as const).map((p) => ({ label: p, value: open.filter((tx) => tx.priority === p).length, color: PRIORITY[p].color })).filter((x) => x.value);

  return (
    <>
      <PageHeader eyebrow={t("Sales")} title={t("Tickets")} subtitle={t(
        "Complaints and problems the agent opened from conversations, ready for your team."
      )} />
      <Stagger className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
        <Rise className="grid grid-cols-3 gap-3 lg:col-span-2 lg:gap-5">
          {[
            { icon: AlertTriangle, label: t("Open"), value: open.length, fmt: undefined },
            { icon: CheckCircle2, label: t("Resolved"), value: resolved.length, fmt: undefined },
            { icon: TicketCheck, label: t("Resolution"), value: rate, fmt: (n: number) => `${n.toFixed(0)}%` },
          ].map((k) => (
            <Card key={k.label} tilt className="p-4 sm:p-5">
              <span className="icon-chip size-10"><k.icon size={18} /></span>
              <p className="mt-3 text-xs font-semibold text-slate-500">{tr(k.label)}</p>
              {all.isPending ? <Skeleton className="mt-1 h-7 w-12" /> : <p className="text-2xl font-extrabold tabular-nums text-navy-900"><AnimatedNumber value={k.value} format={k.fmt} /></p>}
            </Card>
          ))}
        </Rise>
        <Rise className="lg:row-span-2">
          <Card className="pb-5">
            <CardHeader icon={AlertTriangle} title={t("Open by priority")} />
            <div className="mt-3 px-5">
              {all.isPending ? <Skeleton className="mx-auto size-48 rounded-full" /> : pri.length ? (
                <>
                  <Donut data={pri} centerLabel={t("open")} />
                  <div className="mt-3 flex justify-center"><Legend items={pri.map((p) => ({ label: `${tr(p.label)} · ${p.value}`, color: p.color }))} /></div>
                </>
              ) : <Empty icon={CheckCircle2}>{t("Nothing open.")}</Empty>}
            </div>
          </Card>
        </Rise>
        <Rise className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <Segmented id="tickets" value={tab} onChange={setTab} options={[{ value: "open", label: t("Open · {count}", { count: open.length }) }, { value: "resolved", label: t("Resolved · {count}", { count: resolved.length }) }]} />
          </div>
          <div className="space-y-3">
            {all.isPending && [0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}
            {!all.isPending && list.length === 0 && <Card><Empty icon={TicketCheck}>{t("No {tab} tickets.", {
                tab
              })}</Empty></Card>}
            <AnimatePresence initial={false}>
              {list.map((tx) => (
                <motion.div key={tx.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}>
                  <Card className="flex items-center gap-3 overflow-hidden py-3 ps-0 pe-3 sm:pe-4">
                    <span className={clsx("h-12 w-1.5 shrink-0 rounded-e-full bg-gradient-to-b", PRIORITY[tx.priority].rail)} />
                    <div className="min-w-0 flex-1">
                      <p dir="auto" className="truncate text-sm font-bold text-navy-900">{tx.subject}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <Badge tone={PRIORITY[tx.priority].tone} dot>{tr(tx.priority)}</Badge>
                        <span className="flex items-center gap-1"><Clock size={11} /> {timeAgo(tx.created_at)} {t("ago")}</span>
                        {tx.conversation_id && <Link href={`/inbox?c=${tx.conversation_id}`} className="flex items-center gap-1 font-semibold text-brand-600"><Inbox size={11} /> {t("thread")}</Link>}
                      </div>
                    </div>
                    {tx.status === "open" ? (
                      <Button size="sm" onClick={() => resolve.mutate(tx.id)}><CheckCircle2 size={13} /> <span className="hidden sm:inline">{t("Resolve")}</span></Button>
                    ) : (
                      <Button size="sm" variant="secondary" onClick={() => reopen.mutate(tx.id)}><RotateCcw size={13} /> <span className="hidden sm:inline">{t("Reopen")}</span></Button>
                    )}
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </Rise>
      </Stagger>
    </>
  );
}
