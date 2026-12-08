"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Badge, Button, Card, Empty, ErrorText, Input, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";

export default function Knowledge() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const docs = useQuery({
    queryKey: ["documents"],
    queryFn: api.documents,
    // Poll while anything is still being ingested.
    refetchInterval: (query) =>
      query.state.data?.some((d) => d.status === "pending") ? 1_500 : false,
  });
  const upload = useMutation({
    mutationFn: async (files: File[]) => Promise.all(files.map(api.upload)),
    onSettled: () => qc.invalidateQueries({ queryKey: ["documents"] }),
  });
  const remove = useMutation({
    mutationFn: api.deleteDocument,
    onSettled: () => qc.invalidateQueries({ queryKey: ["documents"] }),
  });
  const search = useMutation({ mutationFn: api.search });

  return (
    <>
      <PageHeader
        title="Knowledge base"
        subtitle="The agent answers only from these documents. PDF, Markdown or text, up to 10 MB."
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept=".pdf,.md,.markdown,.txt"
              className="hidden"
              onChange={(e) => e.target.files && upload.mutate([...e.target.files])}
            />
            <Button onClick={() => fileRef.current?.click()} disabled={upload.isPending}>
              <Upload size={14} /> {upload.isPending ? "Uploading…" : "Upload"}
            </Button>
          </>
        }
      />
      <ErrorText error={upload.error} />

      <Card className="divide-y divide-slate-100">
        {docs.data?.length === 0 && <Empty>No documents yet. Upload your FAQ or policies.</Empty>}
        {docs.data?.map((d) => (
          <div key={d.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{d.title}</p>
              <p className="text-xs text-slate-500">
                {d.chunk_count} chunks · {new Date(d.created_at).toLocaleDateString()}
                {d.error && <span className="text-red-600"> · {d.error}</span>}
              </p>
            </div>
            <Badge tone={d.status === "ready" ? "green" : d.status === "failed" ? "red" : "amber"}>
              {d.status}
            </Badge>
            <Button variant="danger" size="sm" onClick={() => remove.mutate(d.id)} aria-label="Delete">
              <Trash2 size={14} />
            </Button>
          </div>
        ))}
      </Card>

      <h2 className="mb-2 mt-8 font-medium">Test retrieval</h2>
      <p className="mb-3 text-sm text-slate-500">
        See exactly which passages the agent would read for a question.
      </p>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) search.mutate(q);
        }}
      >
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. What is your return policy?" dir="auto" />
        <Button variant="secondary" disabled={search.isPending}>
          <Search size={14} /> Search
        </Button>
      </form>
      <div className="mt-3 space-y-2">
        {search.data?.length === 0 && <Empty>Nothing relevant found. The agent would hand off.</Empty>}
        {search.data?.map((c) => (
          <Card key={c.chunk_id} className="p-3">
            <div className="mb-1 flex justify-between text-xs text-slate-500">
              <span>{c.document_title}</span>
              <span>similarity {c.score.toFixed(2)}</span>
            </div>
            <p dir="auto" className="line-clamp-4 text-sm">{c.content}</p>
          </Card>
        ))}
      </div>
    </>
  );
}
