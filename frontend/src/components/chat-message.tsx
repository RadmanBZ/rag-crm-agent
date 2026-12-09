"use client";
import clsx from "clsx";
import { Bot, FileText, UserRound, Wrench } from "lucide-react";
import { motion } from "motion/react";
import type { Message } from "@/lib/types";
import { Badge } from "./ui";
import { t, tr } from "@/lib/i18n";

export function ChatMessage({ m, debug = false }: { m: Message; debug?: boolean }) {
  if (m.role === "system") return null;
  const mine = m.role === "user";
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className={clsx("flex items-end gap-2", mine ? "justify-end" : "justify-start")}
    >
      {!mine && (
        <span
          className={clsx(
            "grid size-7 shrink-0 place-items-center rounded-lg text-white",
            m.role === "agent" ? "bg-gradient-to-br from-amber-300 to-amber-500" : "bg-gradient-to-br from-brand-400 to-navy-700",
          )}
        >
          {m.role === "agent" ? <UserRound size={14} /> : <Bot size={14} />}
        </span>
      )}
      <div className={clsx("max-w-[82%] space-y-1.5", mine && "items-end")}>
        <div
          dir="auto"
          className={clsx(
            "whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
            mine && "rounded-ee-md bg-gradient-to-br from-brand-500 to-navy-700 text-white shadow-[0_8px_20px_-10px_rgb(37_99_235/.8)]",
            m.role === "assistant" && "rounded-es-md bg-white text-navy-900 ring-1 ring-brand-100 shadow-[0_2px_0_var(--color-brand-100),0_8px_20px_-14px_rgb(13_33_82/.4)]",
            m.role === "agent" && "rounded-es-md bg-amber-50 text-navy-900 ring-1 ring-amber-200",
          )}
        >
          {m.role === "agent" && (
            <span className="mb-1 flex items-center gap-1 text-[11px] font-bold text-amber-700">
              <UserRound size={11} /> {t("Team member")}</span>
          )}
          {m.content}
        </div>
        {m.citations.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {m.citations.map((c, i) => (
              <span
                key={i}
                title={c.snippet}
                className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2 py-0.5 text-[11px] font-medium text-navy-700 ring-1 ring-brand-100"
              >
                {c.type === "tool" ? <Wrench size={10} className="text-brand-500" /> : <FileText size={10} className="text-brand-500" />}
                {tr(c.title)}
              </span>
            ))}
          </div>
        )}
        {debug && m.role === "assistant" && (
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={m.meta.grounded ? "green" : "amber"} dot>
              {m.meta.grounded ? t("grounded") : t("handed off")}
            </Badge>
            {m.meta.language && <Badge>{m.meta.language}</Badge>}
            {m.meta.latency_ms !== undefined && <Badge>{t("{latency_ms} ms", {
                latency_ms: m.meta.latency_ms
              })}</Badge>}
            {m.meta.tools?.map((tx) => (
              <Badge key={tx.name} tone={tx.ok ? "brand" : "red"}>
                {tx.name}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
