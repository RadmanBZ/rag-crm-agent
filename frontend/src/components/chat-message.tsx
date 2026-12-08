import clsx from "clsx";
import { FileText, UserRound, Wrench } from "lucide-react";
import type { Message } from "@/lib/types";
import { Badge } from "./ui";

export function ChatMessage({ m, debug = false }: { m: Message; debug?: boolean }) {
  if (m.role === "system") return null;
  const mine = m.role === "user";
  return (
    <div className={clsx("flex", mine ? "justify-end" : "justify-start")}>
      <div className="max-w-[80%] space-y-1.5">
        <div
          dir="auto"
          className={clsx(
            "whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
            mine && "rounded-br-sm bg-brand-600 text-white",
            m.role === "assistant" && "rounded-bl-sm border border-slate-200 bg-white",
            m.role === "agent" && "rounded-bl-sm border border-amber-200 bg-amber-50",
          )}
        >
          {m.role === "agent" && (
            <span className="mb-1 flex items-center gap-1 text-xs font-medium text-amber-700">
              <UserRound size={12} /> Team member
            </span>
          )}
          {m.content}
        </div>
        {m.citations.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {m.citations.map((c, i) => (
              <span
                key={i}
                title={c.snippet}
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
              >
                {c.type === "tool" ? <Wrench size={11} /> : <FileText size={11} />}
                {c.title}
              </span>
            ))}
          </div>
        )}
        {debug && m.role === "assistant" && (
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={m.meta.grounded ? "green" : "amber"}>
              {m.meta.grounded ? "grounded" : "handed off"}
            </Badge>
            {m.meta.language && <Badge>{m.meta.language}</Badge>}
            {m.meta.latency_ms !== undefined && <Badge>{m.meta.latency_ms} ms</Badge>}
            {m.meta.tools?.map((t) => (
              <Badge key={t.name} tone={t.ok ? "brand" : "red"}>
                {t.name}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
