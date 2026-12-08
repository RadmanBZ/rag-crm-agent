import Link from "next/link";
import { Bot, Languages, ShieldCheck, Users, Wrench, Quote } from "lucide-react";

const FEATURES = [
  { icon: Quote, title: "Cited answers", text: "Every reply links to the document or tool result it came from. No source, no answer." },
  { icon: Users, title: "Human hand-off", text: "Unsure or upset customer? The conversation moves to your team's inbox instantly." },
  { icon: Wrench, title: "Real actions", text: "Checks order status, opens tickets and saves leads straight into the CRM." },
  { icon: Languages, title: "EN · AR · FA", text: "Answers in the customer's language, RTL included, from documents in any of them." },
  { icon: Bot, title: "Built-in CRM", text: "Contacts, deal pipeline and AI lead scoring with a suggested next step." },
  { icon: ShieldCheck, title: "Isolated by design", text: "Postgres Row-Level Security keeps every business's data separate." },
];

export default function Landing() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <nav className="mb-16 flex items-center justify-between">
        <span className="font-semibold">RAG CRM Agent</span>
        <div className="flex gap-2 text-sm">
          <Link href="/login" className="rounded-lg px-3 py-2 hover:bg-slate-100">Log in</Link>
          <Link href="/signup" className="rounded-lg bg-brand-600 px-3 py-2 font-medium text-white hover:bg-brand-700">
            Start free
          </Link>
        </div>
      </nav>
      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
        An AI agent that answers your customers, from your documents, with sources.
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-slate-600">
        Upload your policies and catalogue. The agent replies on your website chat in English,
        Arabic and Persian, hands tricky conversations to your team, and turns chats into leads.
      </p>
      <div className="mt-8 flex gap-3">
        <Link href="/signup" className="rounded-lg bg-brand-600 px-5 py-3 font-medium text-white hover:bg-brand-700">
          Create a workspace
        </Link>
        <a href="https://github.com/RadmanBZ/rag-crm-agent" className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-medium hover:bg-slate-50">
          View source
        </a>
      </div>
      <div className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-xl border border-slate-200 bg-white p-5">
            <Icon className="text-brand-600" size={20} />
            <h3 className="mt-3 font-medium">{title}</h3>
            <p className="mt-1 text-sm text-slate-600">{text}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
