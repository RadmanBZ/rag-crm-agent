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
import { change, langName, pct, pointChange } from "@/lib/format";
import { t, tr } from "@/lib/i18n";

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
  const tx = a.data?.totals;
  const p = a.data?.previous;
  const loading = !a.data;

  const tiles = [
    { icon: MessagesSquare, label: t("Conversations"), value: tx?.conversations ?? 0, delta: change(tx?.conversations ?? null, p?.conversations ?? null), fmt: undefined, suffix: "%", good: true },
    { icon: Activity, label: t("Customer messages"), value: tx?.customer_messages ?? 0, delta: change(tx?.customer_messages ?? null, p?.customer_messages ?? null), fmt: undefined, suffix: "%", good: true },
    { icon: Gauge, label: t("Answered with sources"), value: (tx?.grounded_rate ?? 0) * 100, delta: pointChange(tx?.grounded_rate ?? null, p?.grounded_rate ?? null), fmt: (n: number) => `${n.toFixed(1)}%`, suffix: "pt", good: true },
    { icon: Timer, label: t("Avg agent latency"), value: tx?.avg_latency_ms ?? 0, delta: change(tx?.avg_latency_ms ?? null, p?.avg_latency_ms ?? null), fmt: (n: number) => `${Math.round(n)} ms`, suffix: "%", good: false },
  ];

  return (
    <>
      <PageHeader eyebrow={t("Insights")} title={t("Analytics")} subtitle={t(
        "How the agent performs: volume, answer quality, speed, languages and when customers write."
      )}
        actions={<Segmented id="range" value={days} onChange={setDays} options={RANGES} />} />

      <Stagger className="grid grid-cols-1 gap-4 lg:grid-cols-6 lg:gap-5">
        {tiles.map((k) => (
          <Rise key={k.label} className="col-span-1 lg:col-span-3 xl:col-span-3 2xl:col-span-3">
            <Card tilt className="flex items-center gap-4 p-5">
              <span className="icon-chip size-12 shrink-0"><k.icon size={20} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-500">{tr(k.label)}</p>
                {loading ? <Skeleton className="mt-1 h-8 w-24" /> : (
                  <p className="text-[26px] font-extrabold tabular-nums tracking-tight text-navy-900">
                    <AnimatedNumber key={`${k.label}-${days}`} value={k.value} format={k.fmt} />
                  </p>
                )}
              </div>
              <div className="text-end">
                <Delta value={k.delta} goodWhenUp={k.good} suffix={k.suffix} />
                <p className="mt-1 text-[10px] text-slate-400">{t("vs previous {days}d", {
                    days
                  })}</p>
              </div>
            </Card>
          </Rise>
        ))}

        <Rise className="lg:col-span-4">
          <Card className="h-full pb-4">
            <CardHeader icon={MessagesSquare} title={t("Volume")} subtitle={t("Conversations and customer messages per day")}
              action={<Legend items={[{ label: t("Messages"), color: SERIES[0] }, { label: t("Conversations"), color: SERIES[1] }]} />} />
            <div className="mt-4 px-3">
              {loading ? <Skeleton className="h-[280px]" /> : (
                <TrendArea height={280} stacked={false} data={a.data!.daily} x="day" series={[
                  { key: "messages", label: t("Messages"), color: SERIES[0] },
                  { key: "conversations", label: t("Conversations"), color: SERIES[1] },
                ]} />
              )}
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-2">
          <Card className="h-full p-5">
            <CardHeader className="!p-0" icon={Gauge} title={t("Answer quality")} subtitle={t("{bot_answers} agent replies", {
              bot_answers: tx?.bot_answers ?? 0
            })} />
            <div className="mt-6 grid grid-cols-2 gap-4">
              {[
                { label: t("With sources"), value: tx?.grounded_rate ?? 0, color: SERIES[0] },
                { label: t("Handed off"), value: tx?.handoff_rate ?? 0, color: SERIES[2] },
              ].map((r) => (
                <div key={r.label} className="flex flex-col items-center gap-2">
                  <Ring value={r.value} size={118} stroke={11} color={r.color}>
                    <span className="text-xl font-extrabold tabular-nums text-navy-900">{pct(r.value)}</span>
                  </Ring>
                  <span className="text-xs font-semibold text-slate-600">{tr(r.label)}</span>
                </div>
              ))}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-2xl bg-brand-50 p-3">
                <p className="text-lg font-extrabold tabular-nums text-navy-900">{t("{avg_latency_ms} ms", {
                    avg_latency_ms: tx?.avg_latency_ms ?? "–"
                  })}</p>
                <p className="text-[11px] text-slate-500">{t("average latency")}</p>
              </div>
              <div className="rounded-2xl bg-brand-50 p-3">
                <p className="text-lg font-extrabold tabular-nums text-navy-900">{t("{p95_latency_ms} ms", {
                    p95_latency_ms: tx?.p95_latency_ms ?? "–"
                  })}</p>
                <p className="text-[11px] text-slate-500">{t("p95 latency")}</p>
              </div>
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-4">
          <Card className="h-full pb-5">
            <CardHeader icon={CalendarClock} title={t("When customers write")} subtitle={t("Customer messages by weekday and hour, in your time zone")} />
            <div className="mt-5 px-5">{loading ? <Skeleton className="h-56" /> : <Heatmap cells={a.data!.heatmap} />}</div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-2">
          <Card className="h-full pb-5">
            <CardHeader icon={Languages} title={t("Languages")} subtitle={t("Agent replies by language")} />
            <div className="mt-3 px-5">
              {loading ? <Skeleton className="mx-auto size-48 rounded-full" /> : (
                <>
                  <Donut centerLabel={t("replies")} data={a.data!.languages.map((l, i) => ({ label: langName(l.key), value: l.count, color: SERIES[i] ?? "#94a3b8" }))} />
                  <div className="mt-3 flex justify-center">
                    <Legend items={a.data!.languages.map((l, i) => ({ label: `${langName(l.key)} ${pct(l.count / Math.max(1, tx?.bot_answers ?? 1))}`, color: SERIES[i] ?? "#94a3b8" }))} />
                  </div>
                </>
              )}
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-3">
          <Card className="h-full pb-4">
            <CardHeader icon={Timer} title={t("Latency")} subtitle={t("Average agent reply time per day (ms)")} />
            <div className="mt-4 px-3">
              {loading ? <Skeleton className="h-[220px]" /> : <TrendLine data={a.data!.daily} x="day" y="avg_latency_ms" label={t("Avg latency (ms)")} color={SERIES[3]} />}
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-3">
          <Card className="h-full pb-4">
            <CardHeader icon={Star} title={t("Lead scores")} subtitle={t("AI score distribution · average {avg_lead_score}", {
              avg_lead_score: tx?.avg_lead_score ?? "–"
            })} />
            <div className="mt-4 px-3">
              {loading ? <Skeleton className="h-[220px]" /> : (
                <Bars data={a.data!.lead_scores} x="key" y="count" label={t("Contacts")} colors={["#bfdbfe", "#93c5fd", "#60a5fa", "#2563eb", "#0d2152"]} />
              )}
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-2">
          <Card className="h-full pb-5">
            <CardHeader icon={PieIcon} title={t("Conversation status")} subtitle={t("Who owns each thread now")} />
            <div className="mt-3 px-5">
              {loading ? <Skeleton className="mx-auto size-48 rounded-full" /> : (
                <>
                  <Donut centerLabel={t("threads")} data={a.data!.statuses.map((s) => ({ label: tr(STATUS_LABEL[s.key] ?? s.key), value: s.count, color: STATUS_COLOR[s.key] ?? "#94a3b8" }))} />
                  <div className="mt-3 flex justify-center">
                    <Legend items={a.data!.statuses.map((s) => ({ label: `${tr(STATUS_LABEL[s.key] ?? s.key)} · ${s.count}`, color: STATUS_COLOR[s.key] ?? "#94a3b8" }))} />
                  </div>
                </>
              )}
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-2">
          <Card className="h-full pb-5">
            <CardHeader icon={Wrench} title={t("Tool calls")} subtitle={t("Actions the agent took")} />
            <div className="mt-5 px-5">
              {loading ? <Skeleton className="h-40" /> : (
                <MeterList color={SERIES[3]} items={a.data!.tools.map((x) => ({ label: x.name.replaceAll("_", " "), value: x.calls, hint: `${x.calls} · ${pct(x.calls ? x.ok / x.calls : null)} ok` }))} />
              )}
            </div>
          </Card>
        </Rise>

        <Rise className="lg:col-span-2">
          <Card className="h-full pb-5">
            <CardHeader icon={Ticket} title={t("Open tickets")} subtitle={t("By priority")} />
            <div className="mt-3 px-5">
              {loading ? <Skeleton className="mx-auto size-48 rounded-full" /> : (
                <>
                  <Donut centerLabel={t("open")} data={a.data!.tickets_by_priority.map((s) => ({ label: tr(s.key), value: s.count, color: PRIORITY_COLOR[s.key] ?? "#94a3b8" }))} />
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
            <CardHeader icon={BookOpen} title={t("What the agent cites")} subtitle={t("Documents and tool results behind its answers")} />
            <div className="mt-4 px-3">
              {loading ? <Skeleton className="h-[260px]" /> : (
                <Bars horizontal height={Math.max(180, a.data!.top_sources.length * 38)} x="title" y="count" label={t("Citations")} color={SERIES[1]}
                  data={a.data!.top_sources.map((s) => ({ title: s.type === "tool" ? t("tool: {title}", {
                    title: s.title
                  }) : s.title, count: s.count }))} />
              )}
            </div>
          </Card>
        </Rise>
      </Stagger>
    </>
  );
}
