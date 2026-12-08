"use client";

import { useMutation } from "@tanstack/react-query";
import { RotateCcw, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ChatMessage } from "@/components/chat-message";
import { Button, Card, ErrorText, Input, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import type { Message } from "@/lib/types";

const SAMPLES = [
  "What is your return policy?",
  "Where is my order NH-1042?",
  "هل التوصيل مجاني داخل مسقط؟",
  "قیمت مبل چنده؟ ایمیلم sara@example.com",
];

export default function Playground() {
  const [cid, setCid] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  const send = useMutation({
    mutationFn: async (content: string) => {
      const id = cid ?? (await api.startConversation()).id;
      setCid(id);
      await api.send(id, content);
      return api.messages(id);
    },
    onSuccess: setMessages,
  });

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function submit(content: string) {
    if (!content.trim() || send.isPending) return;
    setMessages((m) => [
      ...m,
      { id: "pending", role: "user", content, citations: [], meta: {}, created_at: "" },
    ]);
    setText("");
    send.mutate(content);
  }

  return (
    <>
      <PageHeader
        title="Playground"
        subtitle="Chat as a customer. Debug badges show grounding, tools, language and latency."
        actions={
          <Button variant="secondary" onClick={() => { setCid(null); setMessages([]); }}>
            <RotateCcw size={14} /> New conversation
          </Button>
        }
      />
      <Card className="flex h-[65vh] flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && (
            <div className="flex flex-wrap gap-2">
              {SAMPLES.map((s) => (
                <button key={s} onClick={() => submit(s)} dir="auto"
                  className="rounded-full border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50">
                  {s}
                </button>
              ))}
            </div>
          )}
          {messages.map((m) => <ChatMessage key={m.id} m={m} debug />)}
          {send.isPending && <p className="text-sm text-slate-400">Agent is thinking…</p>}
          <div ref={bottom} />
        </div>
        <form className="flex gap-2 border-t border-slate-100 p-3"
          onSubmit={(e) => { e.preventDefault(); submit(text); }}>
          <Input value={text} onChange={(e) => setText(e.target.value)} dir="auto"
            placeholder="Ask anything a customer would…" />
          <Button disabled={send.isPending || !text.trim()} aria-label="Send"><Send size={14} /></Button>
        </form>
        <div className="px-3 pb-2"><ErrorText error={send.error} /></div>
      </Card>
    </>
  );
}
