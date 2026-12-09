"use client";
import { ArrowRight, Bot, Code2, Languages, Quote, ShieldCheck, Users, Wrench } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { Ring } from "@/components/charts";
import { Card } from "@/components/ui";
import { t, tr } from "@/lib/i18n";
import { LangSwitch } from "@/components/lang-switch";

const FEATURES = [
  { icon: Quote, title: "Cited answers", text: "Every reply links to the document or tool result it came from. No source, no answer." },
  { icon: Users, title: "Human hand-off", text: "Unsure or upset customer? The thread moves to your team's inbox instantly." },
  { icon: Wrench, title: "Real actions", text: "Checks order status, opens tickets and saves leads straight into the CRM." },
  { icon: Languages, title: "EN · AR · FA", text: "Answers in the customer's language, RTL included, from documents in any of them." },
  { icon: Bot, title: "Built-in CRM", text: "Contacts, a deal pipeline and AI lead scoring with a suggested next step." },
  { icon: ShieldCheck, title: "Isolated by design", text: "Postgres Row-Level Security keeps every business's data separate." },
];

const EASE = [0.16, 1, 0.3, 1] as const;

export default function Landing() {
  return (
    <main className="overflow-hidden">
      <section className="card-navy relative rounded-none rounded-b-[2.5rem] px-5 pb-24 pt-6 sm:px-8">
        <div aria-hidden className="absolute -start-20 top-40 size-[28rem] animate-float-slow rounded-full bg-aqua/20 blur-3xl" />
        <nav className="relative mx-auto flex max-w-6xl items-center justify-between">
          <Logo light />
          <div className="flex items-center gap-2 text-sm">
            <LangSwitch tone="dark" />
            <Link href="/login" className="rounded-xl px-3.5 py-2 font-semibold text-white/80 hover:bg-white/10">{t("Sign in")}</Link>
            <Link href="/signup" className="rounded-xl bg-white px-3.5 py-2 font-bold text-navy-900 shadow-[0_2px_0_var(--color-brand-200)]">{t("Start free")}</Link>
          </div>
        </nav>
        <div className="relative mx-auto mt-16 grid max-w-6xl items-center gap-12 lg:grid-cols-2">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }}>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-sky-glow ring-1 ring-white/15">{t("AI support + sales agent with a built-in CRM")}</span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl">{t("Answers your customers.")}<br />
              <span className="bg-gradient-to-r from-sky-glow via-brand-300 to-white bg-clip-text text-transparent">{t("With sources.")}</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-white/70">{t(
              "Upload your policies and catalogue. RAYZA replies on your website in English, Arabic and Persian, hands tricky conversations to your team, and turns chats into scored leads."
            )}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-b from-brand-400 to-brand-600 px-6 py-3.5 font-bold shadow-[inset_0_1px_0_rgb(255_255_255/.35),0_3px_0_var(--color-navy-700),0_20px_40px_-12px_rgb(59_130_246/.8)] transition hover:brightness-110">{t("Create a workspace")} <ArrowRight size={16} className="rtl:-scale-x-100" />
              </Link>
              <a href="https://github.com/RadmanBZ/rag-crm-agent" className="inline-flex items-center gap-2 rounded-2xl bg-white/10 px-6 py-3.5 font-bold ring-1 ring-white/20 hover:bg-white/15">
                <Code2 size={16} /> {t("Source")}</a>
            </div>
          </motion.div>

          <div className="relative h-[380px] [perspective:1200px]">
            <motion.div initial={{ opacity: 0, rotateX: 20, rotateY: -25, y: 40 }} animate={{ opacity: 1, rotateX: 10, rotateY: -16, y: 0 }}
              transition={{ duration: 1.1, ease: EASE }} className="absolute inset-x-6 top-4 [transform-style:preserve-3d]">
              <div className="card-3d p-5 text-navy-900">
                <div className="flex items-center gap-4">
                  <Ring value={0.87} size={96} stroke={10}><span className="text-lg font-extrabold">87%</span></Ring>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">{t("Answered with sources")}</p>
                    <p className="text-2xl font-extrabold">{t("1,284 chats")}</p>
                    <p className="text-xs text-emerald-600">{t("▲ 12% this month")}</p>
                  </div>
                </div>
                <div className="mt-4 flex h-20 items-end gap-1.5">
                  {[30, 45, 38, 60, 52, 70, 64, 82, 75, 90, 84, 96].map((h, i) => (
                    <motion.span key={i} initial={{ height: 0 }} animate={{ height: `${h}%` }} transition={{ delay: 0.6 + i * 0.05, duration: 0.6 }}
                      className="flex-1 rounded-t-md bg-gradient-to-t from-brand-600 to-sky-glow" />
                  ))}
                </div>
              </div>
            </motion.div>
            <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0, y: [0, -8, 0] }}
              transition={{ opacity: { delay: 0.5 }, x: { delay: 0.5, duration: 0.8 }, y: { duration: 5, repeat: Infinity, ease: "easeInOut" } }}
              className="absolute bottom-6 end-0 w-64">
              <div className="card-3d p-3.5 text-navy-900">
                <p className="text-[11px] font-bold text-slate-500">{t("Customer · Arabic")}</p>
                <p dir="rtl" className="mt-1 rounded-xl bg-brand-50 px-3 py-2 text-sm">هل التوصيل مجاني داخل مسقط؟</p>
                <p dir="rtl" className="mt-2 rounded-xl bg-gradient-to-br from-brand-500 to-navy-700 px-3 py-2 text-sm text-white">نعم، التوصيل مجاني داخل مسقط للطلبات فوق 20 ريال.</p>
                <p className="mt-1.5 text-[10px] text-brand-600">{t("Source: store-policies-ar.md")}</p>
              </div>
            </motion.div>
            <motion.div initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0, y: [0, 8, 0] }}
              transition={{ opacity: { delay: 0.7 }, x: { delay: 0.7, duration: 0.8 }, y: { duration: 6, repeat: Infinity, ease: "easeInOut" } }}
              className="absolute bottom-0 start-0 w-56">
              <div className="card-3d flex items-center gap-3 p-3.5 text-navy-900">
                <span className="icon-chip size-10"><Users size={16} /></span>
                <div>
                  <p className="text-sm font-bold">{t("New lead · score 80")}</p>
                  <p className="text-[11px] text-slate-500">{t("Next step: send a quote")}</p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="mx-auto -mt-10 max-w-6xl px-5 pb-20 sm:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }, i) => (
            <motion.div key={title} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06, duration: 0.6, ease: EASE }}>
              <Card tilt className="p-6">
                <span className="icon-chip size-11"><Icon size={20} /></span>
                <h3 className="mt-4 text-base font-extrabold text-navy-900">{tr(title)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{tr(text)}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>
    </main>
  );
}
