"use client";
import clsx from "clsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bot, CheckCheck, Inbox, MessagesSquare, Search, Send } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { TypingDots } from "@/components/brand";
import { ChatMessage } from "@/components/chat-message";
import { Badge, Button, Card, Empty, Input, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { initials, timeAgo } from "@/lib/format";
import type { InboxItem } from "@/lib/types";
import { t, tr } from "@/lib/i18n";

const FILTERS = [
  { value: "human", label: "Needs a person" },
  { value: "bot", label: "Agent" },
  { value: "closed", label: "Closed" },
  { value: "", label: "All" },
];
const STATUS_TONE = { human: "amber", bot: "brand", closed: "gray" } as const;
const AVATAR = ["from-brand-400 to-navy-700", "from-sky-300 to-brand-600", "from-indigo-400 to-navy-800", "from-cyan-400 to-brand-700"];

const noop = () => () => {};
const readDeepLink = () => new URLSearchParams(window.location.search).get("c");

export default function InboxPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>("human");
  // Deep link from the overview: /inbox?c=<conversation id>. `undefined` = user has not picked yet.
  const deepLink = useSyncExternalStore(noop, readDeepLink, () => null);
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const selectedId = picked === undefined ? deepLink : picked;
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  const list = useQuery({ queryKey: ["inbox", filter], queryFn: () => api.inbox(filter || undefined), refetchInterval: 4_000 });
  const counts = useQuery({ queryKey: ["inbox", "all-counts"], queryFn: () => api.inbox(undefined, 200), refetchInterval: 4_000 });
  const selected: InboxItem | null =
    (selectedId && [...(list.data ?? []), ...(counts.data ?? [])].find((c) => c.conversation_id === selectedId)) || null;
  const setSelected = (c: InboxItem | null) => setPicked(c?.conversation_id ?? null);
  const thread = useQuery({
    queryKey: ["messages", selected?.conversation_id],
    queryFn: () => api.messages(selected!.conversation_id),
    enabled: !!selected,
    refetchInterval: 3_000,
  });

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [thread.data?.length]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["inbox"] });
    qc.invalidateQueries({ queryKey: ["messages", selected?.conversation_id] });
  };
  const reply = useMutation({
    mutationFn: (content: string) => api.agentReply(selected!.conversation_id, content),
    onSuccess: () => { setText(""); refresh(); },
  });
  const status = useMutation({
    mutationFn: (s: "bot" | "closed") => api.setStatus(selected!.conversation_id, s),
    onSuccess: refresh,
  });

  const items = useMemo(
    () => (list.data ?? []).filter((c) => !q || `${c.contact_name ?? ""} ${c.last_message ?? ""}`.toLowerCase().includes(q.toLowerCase())),
    [list.data, q],
  );
  const byStatus = (s: string) => counts.data?.filter((c) => c.status === s).length ?? 0;
  const name = (c: InboxItem) => c.contact_name ?? t("Visitor {id}", { id: c.conversation_id.slice(0, 4) });

  return (
    <>
      <PageHeader eyebrow={t("Conversations")} title={t("Inbox")}
        subtitle={t(
          "Threads the agent handed to your team, plus everything it handled on its own."
        )}
        actions={
          <div className="flex gap-2">
            {[
              { label: "waiting", n: byStatus("human"), tone: "amber" as const },
              { label: "with agent", n: byStatus("bot"), tone: "brand" as const },
              { label: "closed", n: byStatus("closed"), tone: "gray" as const },
            ].map((s) => <Badge key={s.label} tone={s.tone} dot>{s.n} {tr(s.label)}</Badge>)}
          </div>
        } />

      <div className="grid gap-4 lg:h-[calc(100dvh-220px)] lg:min-h-[560px] lg:grid-cols-[360px_1fr]">
        <Card className={clsx("flex min-h-[60dvh] flex-col overflow-hidden lg:min-h-0", selected && "hidden lg:flex")}>
          <div className="space-y-3 border-b border-brand-100 p-3">
            <div className="relative">
              <Search size={15} className="absolute start-3 top-1/2 -translate-y-1/2 text-brand-500" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search conversations")} className="h-10 ps-9" />
            </div>
            <Segmented id="inbox" value={filter} onChange={setFilter} options={FILTERS} className="w-full justify-between" />
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {list.isPending && [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="mb-2 h-16" />)}
            {items.length === 0 && !list.isPending && <Empty icon={Inbox}>{t("Nothing here. All caught up.")}</Empty>}
            <AnimatePresence initial={false}>
              {items.map((c, i) => (
                <motion.button layout key={c.conversation_id} onClick={() => setSelected(c)}
                  initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}
                  transition={{ delay: Math.min(i, 10) * 0.02 }}
                  className={clsx("mb-1 flex w-full items-center gap-3 rounded-2xl p-2.5 text-start transition",
                    selected?.conversation_id === c.conversation_id
                      ? "bg-gradient-to-r from-brand-100 to-brand-50 ring-1 ring-brand-200"
                      : "hover:bg-brand-50/70")}>
                  <span className={clsx("relative grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-xs font-bold text-white shadow-[0_2px_0_var(--color-navy-800)]", AVATAR[i % AVATAR.length])}>
                    {initials(c.contact_name ?? "V")}
                    {c.status === "human" && <span className="absolute -end-0.5 -top-0.5 size-3 rounded-full bg-amber-400 ring-2 ring-white" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-navy-900">{name(c)}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{timeAgo(c.last_message_at)}</span>
                    </span>
                    <span dir="auto" className="mt-0.5 block truncate text-xs text-slate-500">{c.last_message}</span>
                  </span>
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
        </Card>

        <Card className={clsx("flex min-h-[70dvh] flex-col overflow-hidden lg:min-h-0", !selected && "hidden lg:flex")}>
          {!selected ? (
            <div className="grid flex-1 place-items-center">
              <Empty icon={MessagesSquare}>{t("Pick a conversation to read the thread and reply.")}</Empty>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-brand-100 px-3 py-2.5 sm:px-4">
                <button onClick={() => setSelected(null)} className="grid size-9 place-items-center rounded-xl text-navy-700 hover:bg-brand-50 lg:hidden" aria-label={t("Back")}>
                  <ArrowLeft size={18} className="rtl:-scale-x-100" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-navy-900">{name(selected)}</p>
                  <div className="mt-0.5 flex gap-1.5">
                    <Badge tone={STATUS_TONE[selected.status]} dot>{selected.status === "bot" ? t("agent") : selected.status}</Badge>
                    <Badge>{tr(selected.channel)}</Badge>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="secondary" onClick={() => status.mutate("bot")} disabled={selected.status === "bot"}>
                    <Bot size={13} /> <span className="hidden sm:inline">{t("Return to agent")}</span>
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => status.mutate("closed")} disabled={selected.status === "closed"}>
                    <CheckCheck size={13} /> <span className="hidden sm:inline">{t("Close")}</span>
                  </Button>
                </div>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto bg-gradient-to-b from-brand-50/60 to-white p-4">
                {thread.isPending && <div className="flex gap-2 text-xs text-slate-400"><TypingDots /> {t("loading thread")}</div>}
                {thread.data?.map((m) => <ChatMessage key={m.id} m={m} debug />)}
                <div ref={bottom} />
              </div>
              <form className="flex gap-2 border-t border-brand-100 p-3"
                onSubmit={(e) => { e.preventDefault(); if (text.trim()) reply.mutate(text); }}>
                <Input value={text} onChange={(e) => setText(e.target.value)} dir="auto" placeholder={t("Reply as a team member (the agent pauses)…")} />
                <Button disabled={reply.isPending || !text.trim()} aria-label={t("Send")} className="w-11 shrink-0 px-0"><Send size={15} className="rtl:-scale-x-100" /></Button>
              </form>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
