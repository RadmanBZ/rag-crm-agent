"use client";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Cpu, Database, KeyRound, LogOut, Server, ShieldCheck, UserCog } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Rise, Stagger } from "@/components/motion";
import { Badge, Button, Card, CardHeader, Skeleton, PageHeader } from "@/components/ui";
import { API_URL, api, tokenStore } from "@/lib/api";
import { t, tr } from "@/lib/i18n";

function Row({ label, value, copy }: { label: string; value?: string; copy?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-center justify-between gap-3 border-b border-brand-50 py-3 last:border-0">
      <span className="text-xs font-semibold text-slate-500">{label}</span>
      <span className="flex min-w-0 items-center gap-2">
        {value === undefined ? <Skeleton className="h-5 w-32" /> : <span className="truncate font-mono text-xs text-navy-900">{value}</span>}
        {copy && value && (
          <button onClick={() => { navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1200); }}
            className="grid size-7 shrink-0 place-items-center rounded-lg text-brand-600 hover:bg-brand-50" aria-label={t("Copy {label}", {
            label
          })}>
            {done ? <Check size={13} /> : <Copy size={13} />}
          </button>
        )}
      </span>
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const me = useQuery({ queryKey: ["me"], queryFn: api.me });
  return (
    <>
      <PageHeader eyebrow={t("Agent")} title={t("Settings")} subtitle={t("Workspace details, keys and how your data is protected.")} />
      <Stagger className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        <Rise>
          <Card navy className="p-6">
            <div className="relative flex items-center gap-4">
              <span className="grid size-16 place-items-center rounded-2xl bg-white/10 text-2xl font-extrabold ring-1 ring-white/20">
                {me.data?.tenant_name?.[0] ?? "R"}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-300">{t("Workspace")}</p>
                <p className="truncate text-xl font-extrabold">{me.data?.tenant_name ?? "…"}</p>
                <Badge tone="navy" className="mt-1 bg-white/10 ring-white/20">{me.data?.role ?? "…"}</Badge>
              </div>
            </div>
          </Card>
        </Rise>
        <Rise>
          <Card className="pb-2">
            <CardHeader icon={KeyRound} title={t("Keys and endpoints")} subtitle={t("The widget key is public by design; it can only start visitor chats.")} />
            <div className="mt-2 px-5">
              <Row label={t("Widget key")} value={me.data?.widget_key} copy />
              <Row label={t("API endpoint")} value={API_URL} copy />
              <Row label={t("Workspace ID")} value={me.data?.tenant_id} copy />
            </div>
          </Card>
        </Rise>
        <Rise className="lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {[
              { icon: Database, title: t("Row-Level Security"), text: t(
                "Postgres enforces tenant isolation on every table, even if a query forgets a filter."
              ) },
              { icon: ShieldCheck, title: t("Cited or handed off"), text: t("Answers without a valid source never reach customers.") },
              { icon: Cpu, title: t("Model behind a port"), text: t("Gemini in production; a deterministic offline model for tests and demos.") },
              { icon: UserCog, title: t("Humans decide"), text: t("AI can move a deal forward, never mark it won or lost.") },
            ].map((f) => (
              <Card key={f.title} tilt className="p-5">
                <span className="icon-chip size-10"><f.icon size={18} /></span>
                <p className="mt-3 text-sm font-bold text-navy-900">{tr(f.title)}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{tr(f.text)}</p>
              </Card>
            ))}
          </div>
        </Rise>
        <Rise className="lg:col-span-2">
          <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
            <div className="flex items-center gap-3">
              <span className="icon-chip size-10"><Server size={18} /></span>
              <div>
                <p className="text-sm font-bold text-navy-900">{t("Session")}</p>
                <p className="text-xs text-slate-500">{t("Signed in with a bearer token stored in this browser.")}</p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => { tokenStore.clear(); router.replace("/login"); }}><LogOut size={14} className="rtl:-scale-x-100" /> {t("Log out")}</Button>
          </Card>
        </Rise>
      </Stagger>
    </>
  );
}
