"use client";
import { useQuery } from "@tanstack/react-query";
import { Check, Code2, Copy, Globe2, MessageCircle, MonitorSmartphone, Palette, Play, Send, ShieldCheck, Zap } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Rise, Stagger } from "@/components/motion";
import { Button, Card, CardHeader, PageHeader, Skeleton } from "@/components/ui";
import { API_URL, api } from "@/lib/api";
import { BASE_PATH } from "@/lib/demo";
import { t, tr } from "@/lib/i18n";

const COLORS = ["#1d4ed8", "#0891b2", "#0d2152", "#7c3aed", "#059669", "#db2777"];

export default function WidgetPage() {
  const me = useQuery({ queryKey: ["me"], queryFn: api.me });
  const [color, setColor] = useState(COLORS[0]);
  const [copied, setCopied] = useState(false);
  const [live, setLive] = useState(false);
  const host = useRef<HTMLElement | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const snippet = me.data
    ? `<script src="${origin}${BASE_PATH}/widget.js"\n  data-key="${me.data.widget_key}"\n  data-api="${API_URL}"\n  data-color="${color}" defer></script>`
    : "";

  // "Try it live" loads the real widget on this page, talking to the real public API.
  useEffect(() => {
    if (!live || !me.data) return;
    const before = new Set(Array.from(document.body.children));
    const s = document.createElement("script");
    s.src = `${BASE_PATH}/widget.js`;
    s.dataset.key = me.data.widget_key;
    s.dataset.api = API_URL;
    s.dataset.color = color;
    s.onload = () => {
      host.current = Array.from(document.body.children).find((el) => !before.has(el) && el !== s) as HTMLElement ?? null;
    };
    document.body.appendChild(s);
    return () => {
      s.remove();
      host.current?.remove();
    };
  }, [live, me.data, color]);

  return (
    <>
      <PageHeader eyebrow={t("Agent")} title={t("Website widget")} subtitle={t(
        "One script tag puts the agent on any website. Pick a colour, copy the snippet, and try it live right here."
      )}
        actions={<Button onClick={() => setLive((v) => !v)}><Play size={14} /> {live ? t("Remove live widget") : t("Try it live")}</Button>} />
      <Stagger className="grid grid-cols-1 gap-4 lg:grid-cols-5 lg:gap-5">
        <Rise className="space-y-4 lg:col-span-3">
          <Card className="pb-5">
            <CardHeader icon={Palette} title={t("Brand colour")} subtitle={t("Used for the launcher, header and customer bubbles")} />
            <div className="mt-4 flex flex-wrap gap-3 px-5">
              {COLORS.map((c) => (
                <button key={c} onClick={() => setColor(c)} aria-label={t("Colour {c}", {
                  c
                })}
                  className="relative grid size-11 place-items-center rounded-2xl shadow-[inset_0_1px_0_rgb(255_255_255/.35),0_3px_0_rgb(8_22_58/.6),0_10px_20px_-10px_rgb(8_22_58/.6)] transition hover:-translate-y-0.5"
                  style={{ background: `linear-gradient(140deg, ${c}, #08163a)` }}>
                  {color === c && <motion.span layoutId="swatch" className="absolute -inset-1.5 rounded-[1.1rem] ring-2 ring-brand-400" />}
                  {color === c && <Check size={16} className="text-white" />}
                </button>
              ))}
            </div>
          </Card>
          <Card className="pb-5">
            <CardHeader icon={Code2} title={t("Install")} subtitle={t("Paste before </body> on every page")}
              action={<Button size="sm" variant="secondary" onClick={() => { navigator.clipboard.writeText(snippet); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? t("Copied") : t("Copy")}</Button>} />
            <div className="mx-5 mt-4 overflow-hidden rounded-2xl bg-gradient-to-br from-navy-950 to-navy-800 shadow-[inset_0_1px_0_rgb(255_255_255/.08),0_2px_0_var(--color-navy-950)]">
              <div className="flex gap-1.5 border-b border-white/10 px-4 py-2.5">
                {["#f87171", "#fbbf24", "#34d399"].map((c) => <span key={c} className="size-2.5 rounded-full" style={{ background: c }} />)}
                <span className="ms-2 text-[11px] text-white/40">{t("index.html")}</span>
              </div>
              {me.isPending ? <Skeleton className="m-4 h-20 bg-white/10" /> : (
                <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed text-sky-200">{snippet}</pre>
              )}
            </div>
          </Card>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { icon: Zap, title: "~4 KB, no deps", text: t("Loads after your page, never blocks it.") },
              { icon: ShieldCheck, title: t("Isolated"), text: t("Shadow DOM styles; visitors only see their own thread.") },
              { icon: Globe2, title: t("RTL ready"), text: t("Arabic and Persian render right-to-left.") },
            ].map((f) => (
              <Card key={f.title} tilt className="p-4">
                <span className="icon-chip size-9"><f.icon size={16} /></span>
                <p className="mt-3 text-sm font-bold text-navy-900">{tr(f.title)}</p>
                <p className="mt-0.5 text-xs text-slate-500">{tr(f.text)}</p>
              </Card>
            ))}
          </div>
        </Rise>

        <Rise className="lg:col-span-2">
          <Card className="pb-6">
            <CardHeader icon={MonitorSmartphone} title={t("Preview")} subtitle={t("How customers see it on a phone")} />
            <div className="mt-5 flex justify-center">
              <div className="relative h-[540px] w-[280px] rounded-[2.6rem] bg-gradient-to-b from-navy-800 to-navy-950 p-2.5 shadow-[inset_0_1px_0_rgb(255_255_255/.2),0_4px_0_var(--color-navy-950),0_40px_60px_-20px_rgb(8_22_58/.6)]">
                <div className="absolute left-1/2 top-4 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-navy-950" />
                <div className="flex h-full flex-col overflow-hidden rounded-[2.1rem] bg-white">
                  <div className="px-4 pb-3 pt-10 text-white" style={{ background: `linear-gradient(135deg, #08163a, ${color})` }}>
                    <p className="text-sm font-bold">{me.data?.tenant_name ?? t("Your business")}</p>
                    <p className="text-[10px] text-white/70">{t("Usually replies instantly")}</p>
                  </div>
                  <div className="flex-1 space-y-2.5 bg-gradient-to-b from-brand-50 to-white p-3 text-[12px]">
                    {[
                      { me: true, t: "Is delivery free inside Muscat?" },
                      { me: false, t: "Yes, delivery inside Muscat is free for orders above 20 OMR.", src: "store-policies.md" },
                      { me: true, t: "هل تقبلون الدفع عند الاستلام؟" },
                      { me: false, t: "نعم، الدفع عند الاستلام متاح داخل عُمان للطلبات أقل من 150 ريال.", src: "store-policies-ar.md" },
                    ].map((m, i) => (
                      <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.35 }}
                        className={m.me ? "ms-auto max-w-[80%] rounded-2xl rounded-ee-md px-3 py-2 text-white" : "max-w-[85%] rounded-2xl rounded-es-md bg-white px-3 py-2 text-navy-900 ring-1 ring-brand-100"}
                        style={m.me ? { background: `linear-gradient(140deg, ${color}, #08163a)` } : undefined} dir="auto">
                        {tr(m.t)}
                        {m.src && <p className="mt-1 text-[10px] text-slate-500">{t("Source: {src}", {
                            src: m.src
                          })}</p>}
                      </motion.div>
                    ))}
                  </div>
                  <div className="flex gap-1.5 border-t border-brand-100 p-2.5">
                    <div className="h-8 flex-1 rounded-xl border border-brand-100 px-2.5 text-[11px] leading-8 text-slate-400">{t("Type your message…")}</div>
                    <span className="grid size-8 place-items-center rounded-xl text-white" style={{ background: color }}><Send size={13} className="rtl:-scale-x-100" /></span>
                  </div>
                </div>
                <span className="absolute -bottom-2 -end-5 grid size-14 place-items-center rounded-full text-white shadow-[0_3px_0_#08163a,0_14px_30px_-8px_rgb(8_22_58/.6)]"
                  style={{ background: `linear-gradient(140deg, ${color}, #08163a)` }}><MessageCircle size={22} /></span>
              </div>
            </div>
          </Card>
        </Rise>
      </Stagger>
    </>
  );
}
