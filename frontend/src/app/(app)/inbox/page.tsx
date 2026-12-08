"use client";

import clsx from "clsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, CheckCheck, Send } from "lucide-react";
import { useState } from "react";
import { ChatMessage } from "@/components/chat-message";
import { Badge, Button, Card, Empty, Input, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import type { InboxItem } from "@/lib/types";

const FILTERS = [
  { key: "human", label: "Needs a person" },
  { key: "bot", label: "Bot" },
  { key: "closed", label: "Closed" },
  { key: "", label: "All" },
] as const;

function timeAgo(iso: string | null): string {
  if (!iso) return "";
  const s = Math.max(0, (Date.now() - new Date(iso + (iso.endsWith("Z") ? "" : "Z")).getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export default function InboxPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>("human");
  const [selected, setSelected] = useState<InboxItem | null>(null);
  const [text, setText] = useState("");

  const list = useQuery({
    queryKey: ["inbox", filter],
    queryFn: () => api.inbox(filter || undefined),
    refetchInterval: 4_000,
  });
  const thread = useQuery({
    queryKey: ["messages", selected?.conversation_id],
    queryFn: () => api.messages(selected!.conversation_id),
    enabled: !!selected,
    refetchInterval: 3_000,
  });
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
    onSuccess: (_, s) => { setSelected((c) => (c ? { ...c, status: s } : c)); refresh(); },
  });

  return (
    <>
      <PageHeader title="Inbox" subtitle="Conversations the agent handed to your team, and everything else." />
      <div className="grid h-[72vh] grid-cols-[320px_1fr] gap-4">
        <Card className="flex flex-col overflow-hidden">
          <div className="flex gap-1 border-b border-slate-100 p-2">
            {FILTERS.map((f) => (
              <button key={f.key} onClick={() => setFilter(f.key)}
                className={clsx("rounded-md px-2 py-1 text-xs",
                  filter === f.key ? "bg-brand-50 font-medium text-brand-700" : "text-slate-500 hover:bg-slate-100")}>
                {f.label}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto">
            {list.data?.length === 0 && <Empty>Nothing here. 🎉</Empty>}
            {list.data?.map((c) => (
              <button key={c.conversation_id} onClick={() => setSelected(c)}
                className={clsx("block w-full border-b border-slate-100 px-3 py-2.5 text-left hover:bg-slate-50",
                  selected?.conversation_id === c.conversation_id && "bg-brand-50/60")}>
                <div className="flex items-center justify-between">
                  <span className="truncate text-sm font-medium">
                    {c.contact_name ?? `Visitor ${c.conversation_id.slice(0, 4)}`}
                  </span>
                  <span className="text-xs text-slate-400">{timeAgo(c.last_message_at)}</span>
                </div>
                <p dir="auto" className="mt-0.5 truncate text-xs text-slate-500">{c.last_message}</p>
              </button>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col overflow-hidden">
          {!selected ? (
            <Empty>Select a conversation.</Empty>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">
                    {selected.contact_name ?? `Visitor ${selected.conversation_id.slice(0, 4)}`}
                  </span>
                  <Badge tone={selected.status === "human" ? "amber" : selected.status === "bot" ? "brand" : "gray"}>
                    {selected.status}
                  </Badge>
                  <Badge>{selected.channel}</Badge>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => status.mutate("bot")}
                    disabled={selected.status === "bot"}>
                    <Bot size={13} /> Return to bot
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => status.mutate("closed")}
                    disabled={selected.status === "closed"}>
                    <CheckCheck size={13} /> Close
                  </Button>
                </div>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/50 p-4">
                {thread.data?.map((m) => <ChatMessage key={m.id} m={m} debug />)}
              </div>
              <form className="flex gap-2 border-t border-slate-100 p-3"
                onSubmit={(e) => { e.preventDefault(); if (text.trim()) reply.mutate(text); }}>
                <Input value={text} onChange={(e) => setText(e.target.value)} dir="auto"
                  placeholder="Reply as a team member (the bot pauses)…" />
                <Button disabled={reply.isPending || !text.trim()} aria-label="Send"><Send size={14} /></Button>
              </form>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
