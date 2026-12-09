import type {
  Analytics,
  Contact,
  ContactDetail,
  Conversation,
  Deal,
  DocumentItem,
  InboxItem,
  Me,
  Message,
  PipelineStage,
  RetrievedChunk,
  Stage,
  Ticket,
} from "./types";
import { BASE_PATH, installDemo } from "./demo";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(
  /\/$/,
  "",
);
const TOKEN_KEY = "rayza.token";
installDemo(API_URL);

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const tokenStore = {
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY)),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStore.get();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");

  const res = await fetch(`${API_URL}/api/v1${path}`, { ...init, headers });
  if (res.status === 401 && token) {
    tokenStore.clear();
    // Outside the React tree (plain fetch helper), so a hard redirect is intended here.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (typeof window !== "undefined") window.location.href = `${BASE_PATH}/login`;
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const msg =
      body?.error?.message ??
      (Array.isArray(body?.detail) ? body.detail[0]?.msg : body?.detail) ??
      res.statusText;
    throw new ApiError(res.status, msg);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const json = (body: unknown) => JSON.stringify(body);

export const api = {
  signup: (b: { business_name: string; email: string; password: string }) =>
    request<{ access_token: string }>("/auth/signup", { method: "POST", body: json(b) }),
  login: (b: { email: string; password: string }) =>
    request<{ access_token: string }>("/auth/login", { method: "POST", body: json(b) }),
  me: () => request<Me>("/auth/me"),

  documents: () => request<DocumentItem[]>("/knowledge/documents"),
  upload: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<DocumentItem>("/knowledge/documents", { method: "POST", body: fd });
  },
  deleteDocument: (id: string) =>
    request<void>(`/knowledge/documents/${id}`, { method: "DELETE" }),
  search: (q: string) => request<RetrievedChunk[]>(`/knowledge/search?q=${encodeURIComponent(q)}`),

  startConversation: () =>
    request<Conversation>("/conversations", { method: "POST", body: json({ channel: "web" }) }),
  messages: (cid: string) => request<Message[]>(`/conversations/${cid}/messages`),
  send: (cid: string, content: string) =>
    request<Message>(`/conversations/${cid}/messages`, { method: "POST", body: json({ content }) }),

  inbox: (status?: string, limit = 100) =>
    request<InboxItem[]>(`/inbox?limit=${limit}${status ? `&status=${status}` : ""}`),
  agentReply: (cid: string, content: string) =>
    request<Message>(`/inbox/${cid}/reply`, { method: "POST", body: json({ content }) }),
  setStatus: (cid: string, status: "bot" | "human" | "closed") =>
    request<void>(`/inbox/${cid}/status`, { method: "POST", body: json({ status }) }),

  contacts: (q?: string) =>
    request<Contact[]>(`/crm/contacts${q ? `?q=${encodeURIComponent(q)}` : ""}`),
  contact: (id: string) => request<ContactDetail>(`/crm/contacts/${id}`),
  scoreContact: (id: string) => request<Contact>(`/crm/contacts/${id}/score`, { method: "POST" }),
  deals: () => request<Deal[]>("/crm/deals"),
  updateDeal: (id: string, b: { stage?: Stage; value?: string }) =>
    request<Deal>(`/crm/deals/${id}`, { method: "PATCH", body: json(b) }),
  pipeline: () => request<PipelineStage[]>("/crm/pipeline"),
  tickets: (status?: string) =>
    request<Ticket[]>(`/crm/tickets${status ? `?status=${status}` : ""}`),
  analytics: (days = 30) => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return request<Analytics>(`/analytics/overview?days=${days}&tz=${encodeURIComponent(tz)}`);
  },
  updateContact: (id: string, b: { name?: string }) =>
    request<Contact>(`/crm/contacts/${id}`, { method: "PATCH", body: json(b) }),
  reopenTicket: (id: string) =>
    request<Ticket>(`/crm/tickets/${id}`, { method: "PATCH", body: json({ status: "open" }) }),
  resolveTicket: (id: string) =>
    request<Ticket>(`/crm/tickets/${id}`, { method: "PATCH", body: json({ status: "resolved" }) }),
};
