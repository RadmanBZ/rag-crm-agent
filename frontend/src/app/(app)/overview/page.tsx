"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Bot,
  BookOpen,
  Clock3,
  Gauge,
  Languages,
  MessagesSquare,
  Sparkles,
  TicketCheck,
  TrendingUp,
  UserRoundCheck,
  Wallet,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { Donut, Funnel, Legend, MeterList, Ring, SERIES, Sparkline, TrendArea } from "@/components/charts";
import { AnimatedNumber, Rise, Stagger } from "@/components/motion";
import { Badge, Button, Card, CardHeader, Delta, Empty, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { change, greeting, initials, LANG_NAME, omr, pct, pointChange, timeAgo } from "@/lib/format";

export default function Overview() {
  const me = useQuery({ queryKey: ["me"], queryFn: api.me });
  const a = useQuery({ queryKey: ["analytics", 30], queryFn: () => api.analytics(30) });
  const queue = useQuery({ queryKey: ["inbox", "human"], queryFn: () => api.inbox("human") });
  const pipe = useQuery({ queryKey: ["pipeline"], queryFn: api.pipeline });

  const t = a.data?.totals;
  const prev = a.data?.previous;
  const daily = a.data?.daily ?? [];
  const last14 = daily.slice(-14);

  return (
    <Stagger className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
      {/* Hero */}
      <Rise className="lg:col-span-2">
        <Card navy className="h-full p-6 sm:p-7">
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <Badge tone="navy" className="bg-white/10 ring-white/20">
                <Sparkles size={11} /> Last 30 days
              </Badge>
              <h1 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight sm:text-[30px]">
                {greeting()}, <span className="bg-gradient-to-r from-sky-glow to-white bg-clip-text text-transparent">{me.data?.tenant_name ?? "…"}</span>
              </h1>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-white/70">
                Your agent handled{" "}
                <b className="text-white">{t ? t.conversations.toLocaleString() : "…"} conversations</b> and answered{" "}
                <b className="text-white">{pct(t?.grounded_rate)}</b> of questions with cited sources.
              </p>
              <div className="mt-5 grid grid-cols-3 gap-2 sm:max-w-md">
                {[
                  { icon: Clock3, label: "Avg reply", value: t?.avg_latency_ms != null ? `${t.avg_latency_ms} ms` : "–" },
                  { icon: UserRoundCheck, label: "Hand-offs", value: pct(t?.handoff_rate) },
                  { icon: TrendingUp, label: "Leads", value: t?.contacts ?? "–" },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl bg-white/[0.07] p-3 ring-1 ring-white/10 backdrop-blur">
                    <s.icon size={15} className="text-sky-glow" />
                    <p className="mt-2 text-lg font-extrabold tabular-nums">{s.value}</p>
                    <p className="text-[11px] text-white/55">{s.label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link href="/inbox"><Button variant="light" size="sm">Open inbox <ArrowRight size={13} /></Button></Link>
                <Link href="/playground"><Button variant="light" size="sm">Try the agent</Button></Link>
              </div>
            </div>
            <div className="order-first mx-auto shrink-0 sm:order-none sm:mx-0">
              <Ring value={t?.grounded_rate ?? 0} size={148} stroke={14} color="#60a5fa" track="rgb(255 255 255 / .1)">
                <div>
                  <p className="text-3xl font-extrabold tabular-nums">
                    {t ? <AnimatedNumber value={(t.grounded_rate ?? 0) * 100} format={(n) => `${n.toFixed(0)}%`} /> : "…"}
                  </p>
                  <p className="text-[11px] uppercase tracking-wider text-white/55">AI resolved</p>
                </div>
              </Ring>
            </div>
          </div>
        </Card>
      </Rise>

      {/* Queue */}
      <Rise>
        <Card className="h-full pb-3">
          <CardHeader icon={UserRoundCheck} title="Waiting for a person" subtitle="Hand-offs from the agent"
            action={<Badge tone={queue.data?.length ? "amber" : "green"} dot>{queue.data?.length ?? 0}</Badge>} />
          <ul className="mt-3 space-y-1 px-3">
            {queue.isPending && [0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}
            {queue.data?.length === 0 && <Empty icon={UserRoundCheck}>All caught up.</Empty>}
            {queue.data?.slice(0, 4).map((c) => (
              <li key={c.conversation_id}>
                <Link href={`/inbox?c=${c.conversation_id}`} className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-brand-50">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-xs font-bold text-white shadow-[0_2px_0_#b45309]">
                    {initials(c.contact_name ?? "V")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between text-sm font-semibold text-navy-900">
                      <span className="truncate">{c.contact_name ?? `Visitor ${c.conversation_id.slice(0, 4)}`}</span>
                      <span className="text-[11px] font-medium text-slate-400">{timeAgo(c.last_message_at)}</span>
                    </span>
                    <span dir="auto" className="block truncate text-xs text-slate-500">{c.last_message}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </Rise>

      {/* KPI tiles */}
      <Rise className="lg:col-span-3">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
          <Kpi icon={MessagesSquare} label="Conversations" loading={!t}
            value={t?.conversations ?? 0} delta={change(t?.conversations ?? null, prev?.conversations ?? null)}
            spark={last14.map((d) => d.conversations)} color={SERIES[0]} />
          <Kpi icon={Gauge} label="Resolution rate" loading={!t} format={(n) => `${n.toFixed(0)}%`}
            value={(t?.grounded_rate ?? 0) * 100} delta={pointChange(t?.grounded_rate ?? null, prev?.grounded_rate ?? null)} deltaSuffix="pt"
            spark={last14.map((d) => d.grounded)} color={SERIES[1]} />
          <Kpi icon={Wallet} label="Open pipeline (OMR)" loading={!t}
            value={Number(t?.pipeline_value ?? 0)} sub={`Won ${omr(t?.won_value)} OMR`}
            color={SERIES[3]} footer={<StageStrip stages={(pipe.data ?? []).map((p) => ({ stage: p.stage, count: p.count }))} />} />
          <Kpi icon={TicketCheck} label="Open tickets" loading={!t}
            value={t?.open_tickets ?? 0} sub={`${a.data?.tickets_by_priority.find((x) => x.key === "high")?.count ?? 0} high priority`}
            spark={last14.map((d) => d.handed_off)} color={SERIES[2]} />
        </div>
      </Rise>

      {/* Trend */}
      <Rise className="lg:col-span-2">
        <Card className="h-full pb-4">
          <CardHeader icon={TrendingUp} title="Conversations answered" subtitle="Cited answers vs. hand-offs per day"
            action={<Legend items={[{ label: "Answered with sources", color: SERIES[0] }, { label: "Handed off", color: SERIES[2] }]} />} />
          <div className="mt-4 px-3">
            {a.isPending ? <Skeleton className="h-[260px]" /> : (
              <TrendArea data={daily} x="day" series={[
                { key: "grounded", label: "Answered with sources", color: SERIES[0] },
                { key: "handed_off", label: "Handed off", color: SERIES[2] },
              ]} />
            )}
          </div>
        </Card>
      </Rise>

      {/* Languages */}
      <Rise>
        <Card className="h-full pb-5">
          <CardHeader icon={Languages} title="Languages" subtitle="Replies by customer language" />
          <div className="mt-2 px-5">
            {a.isPending ? <Skeleton className="mx-auto h-[200px] w-[200px] rounded-full" /> : (
              <>
                <Donut centerLabel="replies" data={(a.data?.languages ?? []).map((l, i) => ({
                  label: LANG_NAME[l.key] ?? l.key, value: l.count, color: SERIES[i] ?? "#94a3b8",
                }))} />
                <div className="mt-3 flex justify-center">
                  <Legend items={(a.data?.languages ?? []).map((l, i) => ({
                    label: `${LANG_NAME[l.key] ?? l.key} · ${l.count}`, color: SERIES[i] ?? "#94a3b8",
                  }))} />
                </div>
              </>
            )}
          </div>
        </Card>
      </Rise>

      {/* Funnel */}
      <Rise>
        <Card className="h-full pb-5">
          <CardHeader icon={Wallet} title="Sales pipeline" subtitle="Deals by stage, value in OMR"
            action={<Link href="/pipeline" className="text-xs font-semibold text-brand-600">Open →</Link>} />
          <div className="mt-4 px-5">
            {pipe.isPending ? <Skeleton className="h-48" /> : (
              <Funnel steps={(pipe.data ?? []).filter((p) => p.stage !== "lost").map((p) => ({
                label: p.stage, value: p.count, sub: `${omr(p.value)} OMR`,
              }))} />
            )}
          </div>
        </Card>
      </Rise>

      <Rise>
        <Card className="h-full pb-5">
          <CardHeader icon={Wrench} title="Agent actions" subtitle="Tools the agent called" />
          <div className="mt-5 px-5">
            {a.isPending ? <Skeleton className="h-40" /> : (
              <MeterList items={(a.data?.tools ?? []).map((x) => ({
                label: x.name.replaceAll("_", " "), value: x.calls, hint: `${x.calls} calls · ${pct(x.calls ? x.ok / x.calls : null)} ok`,
              }))} />
            )}
            {a.data?.tools.length === 0 && <Empty icon={Bot}>No tool calls yet.</Empty>}
          </div>
        </Card>
      </Rise>

      <Rise>
        <Card className="h-full pb-5">
          <CardHeader icon={BookOpen} title="Most cited sources" subtitle={`${t?.documents ?? 0} documents · ${t?.chunks ?? 0} chunks`}
            action={<Link href="/knowledge" className="text-xs font-semibold text-brand-600">Manage →</Link>} />
          <div className="mt-5 px-5">
            {a.isPending ? <Skeleton className="h-40" /> : (
              <MeterList color={SERIES[1]} items={(a.data?.top_sources ?? []).slice(0, 5).map((s) => ({
                label: s.type === "tool" ? `⚙ ${s.title.replaceAll("_", " ")}` : s.title, value: s.count,
              }))} />
            )}
          </div>
        </Card>
      </Rise>
    </Stagger>
  );
}

function Kpi({
  icon: Icon, label, value, delta = null, deltaSuffix = "%", sub, spark, color, loading, format, footer,
}: {
  icon: React.ComponentType<{ size?: number }>;
  label: string;
  value: number;
  delta?: number | null;
  deltaSuffix?: string;
  sub?: string;
  spark?: number[];
  footer?: React.ReactNode;
  color: string;
  loading: boolean;
  format?: (n: number) => string;
}) {
  return (
    <Card tilt className="overflow-hidden p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="icon-chip size-10"><Icon size={18} /></span>
        {sub ? <span className="text-right text-[11px] font-medium text-slate-500">{sub}</span> : <Delta value={delta} suffix={deltaSuffix} />}
      </div>
      <p className="mt-4 text-xs font-semibold text-slate-500">{label}</p>
      {loading ? <Skeleton className="mt-1 h-8 w-24" /> : (
        <p className="mt-0.5 text-2xl font-extrabold tabular-nums tracking-tight text-navy-900 sm:text-[28px]">
          <AnimatedNumber value={value} format={format} />
        </p>
      )}
      <div className="-mx-1 mt-2 h-10">
        {spark ? <Sparkline values={spark.length ? spark : [0, 0]} color={color} /> : footer}
      </div>
    </Card>
  );
}

const STAGE_COLOR: Record<string, string> = {
  new: "#bfdbfe", qualified: "#60a5fa", proposal: "#2563eb", won: "#0d2152", lost: "#cbd5e1",
};

function StageStrip({ stages }: { stages: { stage: string; count: number }[] }) {
  const total = stages.reduce((n, s) => n + s.count, 0) || 1;
  return (
    <div className="px-1 pt-2">
      <div className="flex h-3 gap-[2px] overflow-hidden rounded-full">
        {stages.map((s) => (
          <span key={s.stage} title={`${s.stage}: ${s.count}`} style={{ width: `${(s.count / total) * 100}%`, background: STAGE_COLOR[s.stage] }} />
        ))}
      </div>
      <p className="mt-1.5 truncate text-[10px] text-slate-500">
        {stages.map((s) => `${s.count} ${s.stage}`).join(" · ")}
      </p>
    </div>
  );
}
