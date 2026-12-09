"use client";
import { useMutation } from "@tanstack/react-query";
import { Activity, Bot, FileText, Languages, RotateCcw, Send, ShieldCheck, Sparkles, Timer, Wrench } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { TypingDots } from "@/components/brand";
import { ChatMessage } from "@/components/chat-message";
import { Badge, Button, Card, CardHeader, Empty, ErrorText, Input, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { langName } from "@/lib/format";
import type { Message } from "@/lib/types";
import { ltr, t, tr } from "@/lib/i18n";

const SAMPLES = [
  "What is your return policy?",
  "Where is my order NH-1042?",
  "How much is the Oslo 3-seat sofa?",
  "هل التوصيل مجاني داخل مسقط؟",
  "قیمت مبل چنده؟ ایمیلم sara@example.com",
  "My table arrived damaged!",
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
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, send.isPending]);

  function submit(content: string) {
    if (!content.trim() || send.isPending) return;
    setMessages((m) => [...m, { id: `pending-${m.length}`, role: "user", content, citations: [], meta: {}, created_at: "" }]);
    setText("");
    send.mutate(content);
  }

  const last = [...messages].reverse().find((m) => m.role === "assistant");
  const answers = messages.filter((m) => m.role === "assistant");
  const grounded = answers.filter((m) => m.meta.grounded).length;

  return (
    <>
      <PageHeader eyebrow={t("Conversations")} title={t("Playground")}
        subtitle={t(
          "Chat as a customer. The inspector shows grounding, tools, sources, language and latency for every reply."
        )}
        actions={<Button variant="secondary" onClick={() => { setCid(null); setMessages([]); }}><RotateCcw size={14} /> {t("New conversation")}</Button>} />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px] lg:gap-5">
        <Card className="flex h-[68dvh] min-h-[480px] flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b border-brand-100 bg-gradient-to-r from-brand-50 to-white px-4 py-3">
            <span className="relative grid size-10 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-navy-700 text-white shadow-[0_2px_0_var(--color-navy-800)]">
              <Bot size={18} />
              <span className="absolute -bottom-0.5 -end-0.5 size-3 rounded-full bg-emerald-400 ring-2 ring-white" />
            </span>
            <div>
              <p className="text-sm font-bold text-navy-900">{t("RAYZA agent")}</p>
              <p className="text-[11px] text-slate-500">{send.isPending ? t("typing…") : t("Answers from your knowledge base")}</p>
            </div>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto bg-gradient-to-b from-brand-50/50 to-white p-4 sm:p-5">
            {messages.length === 0 && (
              <div className="grid h-full place-items-center">
                <div className="text-center">
                  <motion.span animate={{ rotate: [0, 8, -8, 0] }} transition={{ duration: 3, repeat: Infinity }} className="icon-chip mx-auto size-14"><Sparkles size={24} /></motion.span>
                  <p className="mt-3 text-sm font-bold text-navy-900">{t("Ask what a customer would")}</p>
                  <p className="text-xs text-slate-500">{t("English, Arabic or Persian")}</p>
                  <div className="mt-4 flex max-w-lg flex-wrap justify-center gap-2">
                    {SAMPLES.map((s, i) => (
                      <motion.button key={s} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }}
                        onClick={() => submit(s)} dir="auto"
                        className="rounded-full bg-white px-3.5 py-2 text-xs font-medium text-navy-800 shadow-[0_2px_0_var(--color-brand-100),0_6px_14px_-8px_rgb(13_33_82/.3)] ring-1 ring-brand-100 transition hover:-translate-y-0.5 hover:ring-brand-300">
                        {tr(s)}
                      </motion.button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {messages.map((m) => <ChatMessage key={m.id} m={m} debug />)}
            {send.isPending && (
              <div className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-brand-400 to-navy-700 text-white"><Bot size={14} /></span>
                <span className="rounded-2xl rounded-es-md bg-white px-4 py-3 ring-1 ring-brand-100"><TypingDots /></span>
              </div>
            )}
            <div ref={bottom} />
          </div>
          <form className="flex gap-2 border-t border-brand-100 p-3" onSubmit={(e) => { e.preventDefault(); submit(text); }}>
            <Input value={text} onChange={(e) => setText(e.target.value)} dir="auto" placeholder={t("Ask anything a customer would…")} />
            <Button disabled={send.isPending || !text.trim()} aria-label={t("Send")} className="w-11 shrink-0 px-0"><Send size={15} className="rtl:-scale-x-100" /></Button>
          </form>
          <div className="px-3 pb-2"><ErrorText error={send.error} /></div>
        </Card>

        <div className="space-y-4">
          <Card className="pb-4">
            <CardHeader icon={Activity} title={t("Inspector")} subtitle={t("Latest agent reply")} />
            {!last ? <Empty>{t("Send a message to inspect the reply.")}</Empty> : (
              <div className="mt-4 grid grid-cols-2 gap-2 px-4">
                {[
                  { icon: ShieldCheck, label: t("Grounded"), value: last.meta.grounded ? "yes" : "no", ok: !!last.meta.grounded },
                  { icon: Timer, label: t("Latency"), value: ltr(`${last.meta.latency_ms ?? "–"} ms`), ok: true },
                  { icon: Languages, label: t("Language"), value: langName(last.meta.language ?? "") ?? "–", ok: true },
                  { icon: FileText, label: t("Passages read"), value: String(last.meta.retrieved ?? 0), ok: true },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl bg-brand-50 p-3 ring-1 ring-brand-100">
                    <s.icon size={14} className={s.ok ? "text-brand-600" : "text-amber-500"} />
                    <p className="mt-1.5 text-sm font-extrabold text-navy-900">{s.value}</p>
                    <p className="text-[11px] text-slate-500">{tr(s.label)}</p>
                  </div>
                ))}
                <div className="col-span-2 rounded-2xl bg-brand-50 p-3 ring-1 ring-brand-100">
                  <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-slate-500"><Wrench size={12} /> {t("Tools")}</p>
                  <div className="flex flex-wrap gap-1">
                    {last.meta.tools?.length ? last.meta.tools.map((tx) => <Badge key={tx.name} tone={tx.ok ? "brand" : "red"}>{tx.name}</Badge>) : <span className="text-xs text-slate-400">{t("none")}</span>}
                  </div>
                </div>
              </div>
            )}
          </Card>
          <Card navy className="p-5">
            <p className="relative text-xs font-semibold uppercase tracking-[0.16em] text-brand-300">{t("This session")}</p>
            <div className="relative mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                { label: "replies", value: answers.length },
                { label: "grounded", value: grounded },
                { label: "hand-offs", value: answers.length - grounded },
              ].map((s) => (
                <div key={s.label} className="rounded-xl bg-white/[0.07] p-2.5 ring-1 ring-white/10">
                  <p className="text-xl font-extrabold tabular-nums">{s.value}</p>
                  <p className="text-[10px] text-white/55">{tr(s.label)}</p>
                </div>
              ))}
            </div>
            <p className="relative mt-3 text-[11px] leading-relaxed text-white/55">{t(
              "No source, no answer: replies without a valid citation become a polite hand-off to your team."
            )}</p>
          </Card>
        </div>
      </div>
    </>
  );
}
