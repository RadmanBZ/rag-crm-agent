"use client";

import clsx from "clsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, FileText, Layers, Quote, Search, Trash2, UploadCloud } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { Spinner } from "@/components/brand";
import { AnimatedNumber, Rise, Stagger } from "@/components/motion";
import { Badge, Button, Card, CardHeader, Empty, ErrorText, Input, PageHeader, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { dateLocale, t, tr } from "@/lib/i18n";

const EXT_COLOR: Record<string, string> = { pdf: "from-rose-400 to-rose-600", md: "from-brand-400 to-navy-700", txt: "from-cyan-400 to-brand-600" };

export default function Knowledge() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [drag, setDrag] = useState(false);
  const docs = useQuery({
    queryKey: ["documents"],
    queryFn: api.documents,
    // Poll while anything is still being ingested.
    refetchInterval: (query) => (query.state.data?.some((d) => d.status === "pending") ? 1_500 : false),
  });
  const a = useQuery({ queryKey: ["analytics", 30], queryFn: () => api.analytics(30) });
  const upload = useMutation({
    mutationFn: async (files: File[]) => Promise.all(files.map(api.upload)),
    onSettled: () => qc.invalidateQueries({ queryKey: ["documents"] }),
  });
  const remove = useMutation({ mutationFn: api.deleteDocument, onSettled: () => qc.invalidateQueries({ queryKey: ["documents"] }) });
  const search = useMutation({ mutationFn: api.search });
  const cited = new Map(a.data?.top_sources.filter((s) => s.type === "document").map((s) => [s.title, s.count]));
  const chunks = docs.data?.reduce((n, d) => n + d.chunk_count, 0) ?? 0;

  return (
    <>
      <PageHeader eyebrow={t("Agent")} title={t("Knowledge base")} subtitle={t(
        "The agent answers only from these documents. PDF, Markdown or text up to 10 MB, in any language."
      )} />
      <Stagger className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
        <Rise className="lg:col-span-2">
          <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) upload.mutate([...e.dataTransfer.files]); }}>
            <Card navy className={clsx("flex flex-col items-center gap-4 p-6 text-center transition sm:flex-row sm:text-start", drag && "ring-4 ring-brand-300")}>
              <motion.span animate={{ y: [0, -6, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                className="relative grid size-16 shrink-0 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/20">
                {upload.isPending ? <Spinner className="size-7" /> : <UploadCloud size={28} className="text-sky-glow" />}
              </motion.span>
              <div className="relative flex-1">
                <p className="text-lg font-extrabold">{t("Drop files to teach the agent")}</p>
                <p className="mt-1 text-sm text-white/65">{t("Files are split into passages, embedded and searchable in seconds.")}</p>
              </div>
              <input ref={fileRef} type="file" multiple accept=".pdf,.md,.markdown,.txt" className="hidden"
                onChange={(e) => e.target.files && upload.mutate([...e.target.files])} />
              <Button variant="light" className="relative" onClick={() => fileRef.current?.click()} disabled={upload.isPending}>
                {upload.isPending ? t("Uploading…") : t("Choose files")}
              </Button>
            </Card>
          </div>
          <div className="mt-2"><ErrorText error={upload.error} /></div>
        </Rise>
        <Rise className="grid grid-cols-2 gap-3 lg:gap-5">
          {[
            { icon: FileText, label: t("Documents"), value: docs.data?.length ?? 0 },
            { icon: Layers, label: t("Passages"), value: chunks },
          ].map((k) => (
            <Card key={k.label} tilt className="p-4 sm:p-5">
              <span className="icon-chip size-10"><k.icon size={18} /></span>
              <p className="mt-3 text-xs font-semibold text-slate-500">{tr(k.label)}</p>
              <p className="text-2xl font-extrabold tabular-nums text-navy-900"><AnimatedNumber value={k.value} /></p>
            </Card>
          ))}
        </Rise>

        <Rise className="lg:col-span-3">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {docs.isPending && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-36" />)}
            {docs.data?.length === 0 && <Card className="sm:col-span-2 xl:col-span-4"><Empty icon={BookOpen}>{t("No documents yet. Upload your FAQ, policies or price list.")}</Empty></Card>}
            <AnimatePresence>
              {docs.data?.map((d) => {
                const ext = d.title.split(".").pop()?.toLowerCase() ?? "txt";
                return (
                  <motion.div key={d.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
                    <Card tilt className="p-4">
                      <div className="flex items-start justify-between">
                        <span className={clsx("grid size-11 place-items-center rounded-xl bg-gradient-to-br text-[10px] font-extrabold uppercase text-white shadow-[0_2px_0_var(--color-navy-800)]", EXT_COLOR[ext] ?? EXT_COLOR.txt)}>{ext}</span>
                        <Badge tone={d.status === "ready" ? "green" : d.status === "failed" ? "red" : "amber"} dot>{tr(d.status)}</Badge>
                      </div>
                      <p className="mt-3 truncate text-sm font-bold text-navy-900" title={tr(d.title)}>{tr(d.title)}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{t("{chunk_count} passage", {
                          chunk_count: d.chunk_count
                        })}{d.chunk_count === 1 ? "" : "s"}· {new Date(d.created_at).toLocaleDateString(dateLocale())}</p>
                      {d.error && <p className="mt-1 text-xs text-rose-600">{d.error}</p>}
                      <div className="mt-3 flex items-center justify-between">
                        <span className="flex items-center gap-1 text-xs font-semibold text-brand-700"><Quote size={12} /> {t("cited {get}×", {
                            get: cited.get(d.title) ?? 0
                          })}</span>
                        <Button variant="danger" size="sm" onClick={() => remove.mutate(d.id)} aria-label={t("Delete {title}", {
                          title: d.title
                        })}><Trash2 size={14} /></Button>
                      </div>
                    </Card>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </Rise>

        <Rise className="lg:col-span-3">
          <Card className="pb-5">
            <CardHeader icon={Search} title={t("Test retrieval")} subtitle={t(
              "See exactly which passages the agent would read for a question, and how similar they are."
            )} />
            <form className="mt-4 flex gap-2 px-5" onSubmit={(e) => { e.preventDefault(); if (q.trim()) search.mutate(q); }}>
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("e.g. What is your return policy?")} dir="auto" />
              <Button disabled={search.isPending} className="shrink-0">{search.isPending ? <Spinner /> : <Search size={14} />} {t("Search")}</Button>
            </form>
            <div className="mt-4 space-y-2.5 px-5">
              {search.data?.length === 0 && <Empty>{t("Nothing relevant found. The agent would hand off.")}</Empty>}
              {search.data?.map((c, i) => (
                <motion.div key={c.chunk_id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
                  className="rounded-2xl bg-brand-50/70 p-3.5 ring-1 ring-brand-100">
                  <div className="mb-2 flex items-center gap-3 text-xs">
                    <span className="font-bold text-navy-800">#{i + 1} {c.document_title}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white">
                      <motion.div className="h-full rounded-full bg-gradient-to-r from-sky-glow to-brand-600" initial={{ width: 0 }} animate={{ width: `${Math.max(4, c.score * 100)}%` }} transition={{ duration: 0.8 }} />
                    </div>
                    <span className="tabular-nums text-slate-500">{c.score.toFixed(2)}</span>
                  </div>
                  <p dir="auto" className="line-clamp-4 text-sm text-navy-900">{c.content}</p>
                </motion.div>
              ))}
            </div>
          </Card>
        </Rise>
      </Stagger>
    </>
  );
}
