"use client";

import { useQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, Card, PageHeader } from "@/components/ui";
import { API_URL, api } from "@/lib/api";

function Stat({ label, value, href }: { label: string; value: React.ReactNode; href: string }) {
  return (
    <Link href={href}>
      <Card className="p-5 transition hover:border-brand-500">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-semibold">{value}</p>
      </Card>
    </Link>
  );
}

export default function Overview() {
  const me = useQuery({ queryKey: ["me"], queryFn: api.me });
  const queue = useQuery({ queryKey: ["inbox", "human"], queryFn: () => api.inbox("human") });
  const docs = useQuery({ queryKey: ["documents"], queryFn: api.documents });
  const pipe = useQuery({ queryKey: ["pipeline"], queryFn: api.pipeline });
  const tickets = useQuery({ queryKey: ["tickets", "open"], queryFn: () => api.tickets("open") });
  const [copied, setCopied] = useState(false);

  const open = pipe.data?.filter((p) => !["won", "lost"].includes(p.stage));
  const openDeals = open?.reduce((n, p) => n + p.count, 0);
  const wonValue = pipe.data?.find((p) => p.stage === "won")?.value;

  const snippet = me.data
    ? `<script src="${typeof window !== "undefined" ? window.location.origin : ""}/widget.js"\n  data-key="${me.data.widget_key}"\n  data-api="${API_URL}" defer></script>`
    : "";

  return (
    <>
      <PageHeader title="Overview" subtitle="What needs your attention today." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Waiting for a person" value={queue.data?.length ?? "–"} href="/inbox" />
        <Stat label="Open tickets" value={tickets.data?.length ?? "–"} href="/crm" />
        <Stat label="Open deals" value={openDeals ?? "–"} href="/crm" />
        <Stat
          label="Won (OMR)"
          value={wonValue ? Number(wonValue).toLocaleString() : "–"}
          href="/crm"
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-medium">Knowledge base</h2>
          <p className="mt-1 text-sm text-slate-500">
            {docs.data?.length ?? 0} documents,{" "}
            {docs.data?.reduce((n, d) => n + d.chunk_count, 0) ?? 0} searchable chunks.
          </p>
          <Link href="/knowledge" className="mt-3 inline-block text-sm text-brand-600">
            Manage documents →
          </Link>
        </Card>
        <Card className="p-5">
          <h2 className="font-medium">Add the chat to your website</h2>
          <p className="mt-1 text-sm text-slate-500">Paste this before &lt;/body&gt;.</p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
            {snippet}
          </pre>
          <Button
            size="sm"
            variant="secondary"
            className="mt-2"
            onClick={() => {
              navigator.clipboard.writeText(snippet);
              setCopied(true);
            }}
          >
            <Copy size={12} /> {copied ? "Copied" : "Copy"}
          </Button>
        </Card>
      </div>
    </>
  );
}
