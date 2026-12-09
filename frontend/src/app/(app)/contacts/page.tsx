"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Contact as ContactIcon, Flame, Mail, Phone, Search, Sparkles, Star, Users } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { Bars } from "@/components/charts";
import { ContactDrawer } from "@/components/contact-drawer";
import { AnimatedNumber, Rise, Stagger } from "@/components/motion";
import { ScoreRing } from "@/components/score-ring";
import { Badge, Card, CardHeader, Empty, Input, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { initials, timeAgo } from "@/lib/format";
import { t, tr } from "@/lib/i18n";

type Sort = "score" | "recent" | "name";
const AVATAR = ["from-brand-400 to-navy-700", "from-sky-300 to-brand-600", "from-indigo-400 to-navy-800", "from-cyan-400 to-brand-700"];

export default function ContactsPage() {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("score");
  const [open, setOpen] = useState<string | null>(null);
  const contacts = useQuery({ queryKey: ["contacts", q], queryFn: () => api.contacts(q || undefined), placeholderData: keepPreviousData });
  const all = useQuery({ queryKey: ["contacts"], queryFn: () => api.contacts() });

  const rows = useMemo(() => {
    const list = [...(contacts.data ?? [])];
    if (sort === "score") list.sort((a, b) => (b.lead_score ?? -1) - (a.lead_score ?? -1));
    if (sort === "recent") list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    if (sort === "name") list.sort((a, b) => (a.name ?? "~").localeCompare(b.name ?? "~"));
    return list;
  }, [contacts.data, sort]);

  const scored = all.data?.filter((c) => c.lead_score !== null) ?? [];
  const hot = scored.filter((c) => (c.lead_score ?? 0) >= 70).length;
  const avg = scored.length ? scored.reduce((n, c) => n + (c.lead_score ?? 0), 0) / scored.length : 0;
  const buckets = ["0-19", "20-39", "40-59", "60-79", "80-100"].map((k, i) => ({
    key: k, count: scored.filter((c) => Math.min(4, Math.floor((c.lead_score ?? 0) / 20)) === i).length,
  }));

  return (
    <>
      <PageHeader eyebrow={t("Sales")} title={t("Contacts")} subtitle={t(
        "Everyone the agent captured as a lead, scored by AI with a suggested next step."
      )} />
      <Stagger className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
        <Rise className="grid grid-cols-3 gap-3 lg:col-span-2 lg:gap-5">
          {[
            { icon: Users, label: t("Contacts"), value: all.data?.length ?? 0, fmt: undefined },
            { icon: Flame, label: t("Hot leads (70+)"), value: hot, fmt: undefined },
            { icon: Star, label: t("Average score"), value: avg, fmt: (n: number) => n.toFixed(0) },
          ].map((k) => (
            <Card key={k.label} tilt className="p-4 sm:p-5">
              <span className="icon-chip size-10"><k.icon size={18} /></span>
              <p className="mt-3 text-[11px] font-semibold text-slate-500 sm:text-xs">{tr(k.label)}</p>
              {all.isPending ? <Skeleton className="mt-1 h-7 w-12" /> : <p className="text-2xl font-extrabold tabular-nums text-navy-900"><AnimatedNumber value={k.value} format={k.fmt} /></p>}
            </Card>
          ))}
        </Rise>
        <Rise className="lg:row-span-2">
          <Card className="h-full pb-4">
            <CardHeader icon={Sparkles} title={t("Score distribution")} subtitle={t("How warm your leads are")} />
            <div className="mt-4 px-3">
              {all.isPending ? <Skeleton className="h-[220px]" /> : <Bars data={buckets} x="key" y="count" label={t("Contacts")} colors={["#bfdbfe", "#93c5fd", "#60a5fa", "#2563eb", "#0d2152"]} />}
            </div>
            <p className="px-5 text-xs leading-relaxed text-slate-500">{t(
              "Scores come from the conversation transcript. The AI can move a deal forward, never to won or lost."
            )}</p>
          </Card>
        </Rise>
        <Rise className="lg:col-span-2">
          <Card className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-brand-100 p-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search size={15} className="absolute start-3 top-1/2 -translate-y-1/2 text-brand-500" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search name, email or phone")} className="h-10 ps-9" />
              </div>
              <Segmented id="csort" value={sort} onChange={setSort} options={[{ value: "score", label: t("Top score") }, { value: "recent", label: t("Newest") }, { value: "name", label: "A–Z" }]} />
            </div>
            <ul className="divide-y divide-brand-50">
              {contacts.isPending && [0, 1, 2, 3].map((i) => <li key={i} className="p-3"><Skeleton className="h-12" /></li>)}
              {rows.length === 0 && !contacts.isPending && <Empty icon={ContactIcon}>{t("No contacts match.")}</Empty>}
              {rows.map((c, i) => (
                <motion.li key={c.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.025 }}>
                  <button onClick={() => setOpen(c.id)} className="flex w-full items-center gap-3 px-4 py-3 text-start transition hover:bg-brand-50/70">
                    <span className={`grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-xs font-bold text-white shadow-[0_2px_0_var(--color-navy-800)] ${AVATAR[i % AVATAR.length]}`}>
                      {initials(c.name ?? c.email)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span dir="auto" className="block truncate text-sm font-bold text-navy-900">{c.name ?? c.email ?? c.phone}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                        {c.email && <span className="flex items-center gap-1 truncate"><Mail size={11} /> {c.email}</span>}
                        {c.phone && <span className="flex items-center gap-1"><Phone size={11} /> {c.phone}</span>}
                      </span>
                      {c.next_action && <span className="mt-1 hidden text-xs text-navy-700 sm:block">→ {c.next_action}</span>}
                    </span>
                    <span className="hidden text-[11px] text-slate-400 sm:block">{timeAgo(c.created_at)}</span>
                    {c.lead_score !== null && c.lead_score >= 70 && <Badge tone="green" className="hidden sm:inline-flex">{t("hot")}</Badge>}
                    <ScoreRing score={c.lead_score} />
                  </button>
                </motion.li>
              ))}
            </ul>
          </Card>
        </Rise>
      </Stagger>
      <ContactDrawer id={open} onClose={() => setOpen(null)} />
    </>
  );
}
