export type Citation = {
  type: "document" | "tool";
  title: string;
  snippet: string;
  chunk_id?: string;
  document_id?: string;
};

export type MessageMeta = {
  grounded?: boolean;
  needs_human?: boolean;
  language?: string;
  latency_ms?: number;
  retrieved?: number;
  tools?: { name: string; ok: boolean }[];
  handed_off?: boolean;
};

export type Message = {
  id: string;
  role: "user" | "assistant" | "agent" | "system";
  content: string;
  citations: Citation[];
  meta: MessageMeta;
  created_at: string;
};

export type Conversation = { id: string; channel: string; status: string; created_at: string };

export type InboxItem = {
  conversation_id: string;
  channel: string;
  status: "bot" | "human" | "closed";
  assignee_id: string | null;
  contact_id: string | null;
  contact_name: string | null;
  last_message: string | null;
  last_message_at: string | null;
  updated_at: string;
};

export type Me = {
  user_id: string;
  tenant_id: string;
  tenant_name: string;
  role: string;
  widget_key: string;
};

export type DocumentItem = {
  id: string;
  title: string;
  mime_type: string;
  status: "pending" | "ready" | "failed";
  error: string | null;
  chunk_count: number;
  created_at: string;
};

export type RetrievedChunk = {
  chunk_id: string;
  document_id: string;
  document_title: string;
  content: string;
  score: number;
};

export const STAGES = ["new", "qualified", "proposal", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];

export type Contact = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  lead_score: number | null;
  summary: string | null;
  next_action: string | null;
  created_at: string;
};

export type Deal = {
  id: string;
  contact_id: string;
  title: string;
  stage: Stage;
  value: string | null;
  created_at: string;
};

export type ContactDetail = Contact & { deals: Deal[]; conversation_ids: string[] };

export type PipelineStage = { stage: Stage; count: number; value: string };

export type Ticket = {
  id: string;
  conversation_id: string | null;
  subject: string;
  priority: "low" | "normal" | "high";
  status: "open" | "resolved";
  created_at: string;
};

export type Bucket = { key: string; count: number };

export type Analytics = {
  days: number;
  totals: {
    conversations: number;
    customer_messages: number;
    bot_answers: number;
    grounded_rate: number | null;
    handoff_rate: number | null;
    avg_latency_ms: number | null;
    p95_latency_ms: number | null;
    contacts: number;
    avg_lead_score: number | null;
    open_tickets: number;
    pipeline_value: string;
    won_value: string;
    documents: number;
    chunks: number;
  };
  previous: {
    conversations: number;
    customer_messages: number;
    grounded_rate: number | null;
    handoff_rate: number | null;
    avg_latency_ms: number | null;
  };
  daily: {
    day: string;
    conversations: number;
    messages: number;
    grounded: number;
    handed_off: number;
    avg_latency_ms: number | null;
  }[];
  languages: Bucket[];
  channels: Bucket[];
  statuses: Bucket[];
  tools: { name: string; calls: number; ok: number }[];
  heatmap: { dow: number; hour: number; count: number }[];
  top_sources: { title: string; type: string; count: number }[];
  lead_scores: Bucket[];
  tickets_by_priority: Bucket[];
};
