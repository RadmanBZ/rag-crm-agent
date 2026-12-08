"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Activity,
  BookOpen,
  CalendarClock,
  Gauge,
  Languages,
  MessagesSquare,
  PieChart as PieIcon,
  Star,
  Ticket,
  Timer,
  Wrench,
} from "lucide-react";
import { useState } from "react";
import { Bars, Donut, Heatmap, Legend, MeterList, Ring, SERIES, TrendArea, TrendLine } from "@/components/charts";
import { AnimatedNumber, Rise, Stagger } from "@/components/motion";
import { Card, CardHeader, Delta, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { change, LANG_NAME, pct, pointChange } from "@/lib/format";

const RANGES = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
];
const STATUS_COLOR: Record<string, string> = { bot: SERIES[0], human: SERIES[2], closed: "#94a3b8" };
const STATUS_LABEL: Record<string, string> = { bot: "With the agent", human: "With a person", closed: "Closed" };
const PRIORITY_COLOR: Record<string, string> = { high: "#e11d48", normal: SERIES[2], low: "#94a3b8" };

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const a = useQuery({ queryKey: ["analytics", days], queryFn: () => api.analytics(days), placeholderData: keepPreviousData });
  const t = a.data?.totals;
  const p = a.data?.previous;
  const loading = !a.data;

  const tiles = [
    { icon: MessagesSquare, label: "Conversations", value: t?.conversations ?? 0, delta: change(t?.conversations ?? null, p?.conversations ?? null), fmt: undefined, suffix: "%", good: true },
    { icon: Activity, label: "Customer messages", value: t?.customer_messages ?? 0, delta: change(t?.customer_messages ?? null, p?.customer_messages ?? null), fmt: undefined, suffix: "%", good: true },
    { icon: Gauge, label: "Answered with sources", value: (t?.grounded_rate ?? 0) * 100, delta: pointChange(t?.grounded_rate ?? null, p?.grounded_rate ?? null), fmt: (n: number) => `${n.toFixed(1)}%`, suffix: "pt", good: true },
    { icon: Timer, label: "Avg agent latency", value: t?.avg_latency_ms ?? 0, delta: change(t?.avg_latency_ms ?? null, p?.avg_latency_ms ?? null), fmt: (n: number) => `${Math.round(n)} ms`, suffix: "%", good: false },
  ];

  return (
    <>
      <PageHeader eyebrow="Insights" title="Analytics" subtitle="How the agent performs: volume, answer quality, speed, languages and when customers write."
        actions={<Segmented id="range" value={days} onChange={setDays} options={RANGES} />} />

      <Stagger className="grid grid-cols-1 gap-4 lg:grid-cols-6 lg:gap-5">
        {tiles.map((k) => (
          <Rise key={k.label} className="col-span-1 lg:col-span-3 xl:col-span-3 2xl:col-span-3">
            <Card tilt className="flex items-center gap-4 p-5">
              <span className="icon-chip size-12 shrink-0"><k.icon size={20} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-500">{k.label}</p>
                {loading ? <Skeleton className="mt-1 h-8 w-24" /> : (
                  <p className="text-[26px] font-extrabold tabular-nums tracking-tight text-navy-900">
                    <AnimatedNumber key={`${k.label}-${days}`} value={k.value} format={k.fmt} />
                  </p>
                )}
              </div>
              <div className="text-right">
                <Delta value={k.delta} goodWhenUp={k.good} suffix={k.suffix} />
                <p className="mt-1 text-[10px] text-slate-400">vs previous {days}d</p>
              </div>
            </Card>
          </Rise>
        ))}

        <Rise className="lg:col-span-4">
          <Card className="h-full pb-4">
            <CardHeader icon={MessagesSquare} title="Volume" subtitle="Conversations and customer messages per day"
              action={<Legend items={[{ label: "Messages", color: SERIES[0] }, { label: "Conversations", color: SERIES[1] }]} />} />
            <div className="mt-4 px-3">
              {loading ? <Skeleton className="h-[280px]" /> : (
                <TrendArea height={280} stacked={false} data={a.data!.daily} x="day" series={[
                  { key: "messages", label: "Messages", color: SERIES[0] },
                  { key: "conversations", label: "Conversations", color: SERIES[1] },
                ]} />
              )}
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-2">
          <Card className="h-full p-5">
            <CardHeader className="!p-0" icon={Gauge} title="Answer quality" subtitle={`${t?.bot_answers ?? 0} agent replies`} />
            <div className="mt-6 grid grid-cols-2 gap-4">
              {[
                { label: "With sources", value: t?.grounded_rate ?? 0, color: SERIES[0] },
                { label: "Handed off", value: t?.handoff_rate ?? 0, color: SERIES[2] },
              ].map((r) => (
                <div key={r.label} className="flex flex-col items-center gap-2">
                  <Ring value={r.value} size={118} stroke={11} color={r.color}>
                    <span className="text-xl font-extrabold tabular-nums text-navy-900">{pct(r.value)}</span>
                  </Ring>
                  <span className="text-xs font-semibold text-slate-600">{r.label}</span>
                </div>
              ))}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-2xl bg-brand-50 p-3">
                <p className="text-lg font-extrabold tabular-nums text-navy-900">{t?.avg_latency_ms ?? "–"} ms</p>
                <p className="text-[11px] text-slate-500">average latency</p>
              </div>
              <div className="rounded-2xl bg-brand-50 p-3">
                <p className="text-lg font-extrabold tabular-nums text-navy-900">{t?.p95_latency_ms ?? "–"} ms</p>
                <p className="text-[11px] text-slate-500">p95 latency</p>
              </div>
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-4">
          <Card className="h-full pb-5">
            <CardHeader icon={CalendarClock} title="When customers write" subtitle="Customer messages by weekday and hour, in your time zone" />
            <div className="mt-5 px-5">{loading ? <Skeleton className="h-56" /> : <Heatmap cells={a.data!.heatmap} />}</div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-2">
          <Card className="h-full pb-5">
            <CardHeader icon={Languages} title="Languages" subtitle="Agent replies by language" />
            <div className="mt-3 px-5">
              {loading ? <Skeleton className="mx-auto size-48 rounded-full" /> : (
                <>
                  <Donut centerLabel="replies" data={a.data!.languages.map((l, i) => ({ label: LANG_NAME[l.key] ?? l.key, value: l.count, color: SERIES[i] ?? "#94a3b8" }))} />
                  <div className="mt-3 flex justify-center">
                    <Legend items={a.data!.languages.map((l, i) => ({ label: `${LANG_NAME[l.key] ?? l.key} ${pct(l.count / Math.max(1, t?.bot_answers ?? 1))}`, color: SERIES[i] ?? "#94a3b8" }))} />
                  </div>
                </>
              )}
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-3">
          <Card className="h-full pb-4">
            <CardHeader icon={Timer} title="Latency" subtitle="Average agent reply time per day (ms)" />
            <div className="mt-4 px-3">
              {loading ? <Skeleton className="h-[220px]" /> : <TrendLine data={a.data!.daily} x="day" y="avg_latency_ms" label="Avg latency (ms)" color={SERIES[3]} />}
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-3">
          <Card className="h-full pb-4">
            <CardHeader icon={Star} title="Lead scores" subtitle={`AI score distribution · average ${t?.avg_lead_score ?? "–"}`} />
            <div className="mt-4 px-3">
              {loading ? <Skeleton className="h-[220px]" /> : (
                <Bars data={a.data!.lead_scores} x="key" y="count" label="Contacts" colors={["#bfdbfe", "#93c5fd", "#60a5fa", "#2563eb", "#0d2152"]} />
              )}
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-2">
          <Card className="h-full pb-5">
            <CardHeader icon={PieIcon} title="Conversation status" subtitle="Who owns each thread now" />
            <div className="mt-3 px-5">
              {loading ? <Skeleton className="mx-auto size-48 rounded-full" /> : (
                <>
                  <Donut centerLabel="threads" data={a.data!.statuses.map((s) => ({ label: STATUS_LABEL[s.key] ?? s.key, value: s.count, color: STATUS_COLOR[s.key] ?? "#94a3b8" }))} />
                  <div className="mt-3 flex justify-center">
                    <Legend items={a.data!.statuses.map((s) => ({ label: `${STATUS_LABEL[s.key] ?? s.key} · ${s.count}`, color: STATUS_COLOR[s.key] ?? "#94a3b8" }))} />
                  </div>
                </>
              )}
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-2">
          <Card className="h-full pb-5">
            <CardHeader icon={Wrench} title="Tool calls" subtitle="Actions the agent took" />
            <div className="mt-5 px-5">
              {loading ? <Skeleton className="h-40" /> : (
                <MeterList color={SERIES[3]} items={a.data!.tools.map((x) => ({ label: x.name.replaceAll("_", " "), value: x.calls, hint: `${x.calls} · ${pct(x.calls ? x.ok / x.calls : null)} ok` }))} />
              )}
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-2">
          <Card className="h-full pb-5">
            <CardHeader icon={Ticket} title="Open tickets" subtitle="By priority" />
            <div className="mt-3 px-5">
              {loading ? <Skeleton className="mx-auto size-48 rounded-full" /> : (
                <>
                  <Donut centerLabel="open" data={a.data!.tickets_by_priority.map((s) => ({ label: s.key, value: s.count, color: PRIORITY_COLOR[s.key] ?? "#94a3b8" }))} />
                  <div className="mt-3 flex justify-center">
                    <Legend items={a.data!.tickets_by_priority.map((s) => ({ label: `${s.key} · ${s.count}`, color: PRIORITY_COLOR[s.key] ?? "#94a3b8" }))} />
                  </div>
                </>
              )}
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-6">
          <Card className="pb-4">
            <CardHeader icon={BookOpen} title="What the agent cites" subtitle="Documents and tool results behind its answers" />
            <div className="mt-4 px-3">
              {loading ? <Skeleton className="h-[260px]" /> : (
                <Bars horizontal height={Math.max(180, a.data!.top_sources.length * 38)} x="title" y="count" label="Citations" color={SERIES[1]}
                  data={a.data!.top_sources.map((s) => ({ title: s.type === "tool" ? `tool: ${s.title}` : s.title, count: s.count }))} />
              )}
            </div>
          </Card>
        </Rise>
      </Stagger>
    </>
  );
}
