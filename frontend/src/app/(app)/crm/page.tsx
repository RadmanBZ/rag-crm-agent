"use client";

import clsx from "clsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Sparkles, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Card, Empty, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { type Deal, STAGES, type Stage } from "@/lib/types";

const STAGE_STYLE: Record<Stage, string> = {
  new: "border-t-slate-400",
  qualified: "border-t-brand-500",
  proposal: "border-t-amber-500",
  won: "border-t-emerald-500",
  lost: "border-t-red-400",
};

function scoreTone(s: number | null) {
  if (s === null) return "gray" as const;
  return s >= 70 ? ("green" as const) : s >= 40 ? ("amber" as const) : ("gray" as const);
}

export default function CrmPage() {
  const qc = useQueryClient();
  const [openContact, setOpenContact] = useState<string | null>(null);
  const deals = useQuery({ queryKey: ["deals"], queryFn: api.deals });
  const contacts = useQuery({ queryKey: ["contacts"], queryFn: () => api.contacts() });
  const pipe = useQuery({ queryKey: ["pipeline"], queryFn: api.pipeline });
  const tickets = useQuery({ queryKey: ["tickets", "open"], queryFn: () => api.tickets("open") });
  const detail = useQuery({
    queryKey: ["contact", openContact],
    queryFn: () => api.contact(openContact!),
    enabled: !!openContact,
  });

  const byId = useMemo(() => new Map(contacts.data?.map((c) => [c.id, c])), [contacts.data]);
  const invalidate = () =>
    ["deals", "pipeline", "contacts", "contact"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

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
    onSettled: invalidate,
  });
  const score = useMutation({ mutationFn: api.scoreContact, onSettled: invalidate });
  const resolve = useMutation({
    mutationFn: api.resolveTicket,
    onSettled: () => qc.invalidateQueries({ queryKey: ["tickets"] }),
  });

  return (
    <>
      <PageHeader title="CRM" subtitle="Leads the agent captured from conversations, scored by AI." />

      <div className="grid gap-3 lg:grid-cols-5">
        {STAGES.map((stage) => {
          const p = pipe.data?.find((x) => x.stage === stage);
          const items = deals.data?.filter((d) => d.stage === stage) ?? [];
          return (
            <div key={stage}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const id = e.dataTransfer.getData("text/deal");
                if (id) move.mutate({ id, stage });
              }}
              className={clsx("min-h-64 rounded-xl border border-t-4 border-slate-200 bg-white/60 p-2", STAGE_STYLE[stage])}>
              <div className="mb-2 flex items-baseline justify-between px-1">
                <span className="text-sm font-medium capitalize">{stage}</span>
                <span className="text-xs text-slate-400">
                  {p?.count ?? 0} · {Number(p?.value ?? 0).toLocaleString()} OMR
                </span>
              </div>
              <div className="space-y-2">
                {items.map((d) => {
                  const c = byId.get(d.contact_id);
                  return (
                    <div key={d.id} draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/deal", d.id)}
                      onClick={() => setOpenContact(d.contact_id)}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm hover:border-brand-500">
                      <p dir="auto" className="line-clamp-2 text-sm">{d.title}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="truncate text-xs text-slate-500">
                          {c?.name ?? c?.email ?? c?.phone ?? "Unknown"}
                        </span>
                        <Badge tone={scoreTone(c?.lead_score ?? null)}>
                          {c?.lead_score ?? "–"}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="mb-2 mt-8 font-medium">Open tickets</h2>
      <Card className="divide-y divide-slate-100">
        {tickets.data?.length === 0 && <Empty>No open tickets.</Empty>}
        {tickets.data?.map((t) => (
          <div key={t.id} className="flex items-center gap-3 px-4 py-2.5">
            <Badge tone={t.priority === "high" ? "red" : t.priority === "normal" ? "amber" : "gray"}>
              {t.priority}
            </Badge>
            <span dir="auto" className="flex-1 truncate text-sm">{t.subject}</span>
            <Button size="sm" variant="ghost" onClick={() => resolve.mutate(t.id)}>
              <CheckCircle2 size={13} /> Resolve
            </Button>
          </div>
        ))}
      </Card>

      {openContact && (
        <div className="fixed inset-0 z-10 flex justify-end bg-slate-900/20" onClick={() => setOpenContact(null)}>
          <aside className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold">{detail.data?.name ?? "Contact"}</h2>
                <p className="text-sm text-slate-500">
                  {[detail.data?.email, detail.data?.phone].filter(Boolean).join(" · ")}
                </p>
              </div>
              <button onClick={() => setOpenContact(null)} aria-label="Close"><X size={18} /></button>
            </div>
            <Card className="mt-5 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">AI lead score</span>
                <Badge tone={scoreTone(detail.data?.lead_score ?? null)}>
                  {detail.data?.lead_score ?? "not scored"}
                </Badge>
              </div>
              {detail.data?.summary && <p dir="auto" className="mt-3 text-sm">{detail.data.summary}</p>}
              {detail.data?.next_action && (
                <p className="mt-2 text-sm text-slate-600">
                  <span className="font-medium">Next step:</span> {detail.data.next_action}
                </p>
              )}
              <Button size="sm" variant="secondary" className="mt-3"
                disabled={score.isPending} onClick={() => score.mutate(openContact)}>
                <Sparkles size={13} /> {score.isPending ? "Scoring…" : "Score with AI"}
              </Button>
            </Card>
            <h3 className="mb-2 mt-5 text-sm font-medium">Deals</h3>
            <div className="space-y-2">
              {detail.data?.deals.map((d) => (
                <div key={d.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5">
                  <span dir="auto" className="truncate text-sm">{d.title}</span>
                  <select value={d.stage} onChange={(e) => move.mutate({ id: d.id, stage: e.target.value as Stage })}
                    className="rounded-md border border-slate-300 px-1.5 py-1 text-xs capitalize">
                    {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <p className="mt-5 text-xs text-slate-400">
              {detail.data?.conversation_ids.length ?? 0} conversation(s) linked
            </p>
          </aside>
        </div>
      )}
    </>
  );
}
