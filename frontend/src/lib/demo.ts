/**
 * Static live-demo mode (GitHub Pages).
 *
 * `NEXT_PUBLIC_DEMO=1` builds the dashboard with no backend. A fetch interceptor answers every call to
 * the API from a snapshot recorded against the real service (`npm run demo:record`):
 *  - dashboard GETs come from the snapshot, with nearest-variant fallback;
 *  - the playground and the embeddable widget hold conversations in memory and replay the agent's
 *    recorded replies (citations, tools, language, grounding) for the sample questions;
 *  - writes are refused with a clear read-only message.
 * The interceptor sits under window.fetch, so the real widget.js runs unchanged.
 */
export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO === "1";
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const READ_ONLY_MSG = "Live demo is read-only. Run it locally (docker compose up) to edit, reply and upload.";

/** FNV-1a, shared with scripts/demo-record.mjs so both sides derive the same file name. */
export function demoHash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** Sorted params, empty and per-visitor ones (`tz`) dropped, so recorded and live keys line up. */
export function demoKey(method: string, url: string) {
  const [path, qs = ""] = url.split("?");
  const params = [...new URLSearchParams(qs)].filter(([k, v]) => v !== "" && k !== "tz").sort(([a], [b]) => a.localeCompare(b));
  return `${method} ${path}${params.length ? `?${new URLSearchParams(params).toString()}` : ""}`;
}
export const replyKey = (content: string) => `REPLY ${content.trim().toLowerCase()}`;

type Json = unknown;
let index: Promise<string[]> | null = null;
let realFetch: typeof fetch | undefined;
const raw = (...a: Parameters<typeof fetch>) => (realFetch ?? fetch)(...a);
const loadIndex = () => (index ??= raw(`${BASE_PATH}/demo-data/index.json`).then((r) => r.json() as Promise<string[]>));

async function file(key: string): Promise<Json | undefined> {
  if (!(await loadIndex()).includes(key)) return undefined;
  const res = await raw(`${BASE_PATH}/demo-data/${demoHash(key)}.json`);
  return res.ok ? res.json() : undefined;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const reply = (status: number, body?: Json) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function nearest(keys: string[], key: string) {
  const [path, qs = ""] = key.slice(4).split("?");
  const want = new URLSearchParams(qs);
  let best: { key: string; score: number } | null = null;
  for (const k of keys) {
    if (!k.startsWith("GET ")) continue;
    const [p, q = ""] = k.slice(4).split("?");
    if (p !== path) continue;
    const have = new URLSearchParams(q);
    let score = 0;
    want.forEach((v, n) => { score += have.get(n) === v ? 2 : have.has(n) ? -1 : 0; });
    have.forEach((_, n) => { if (!want.has(n)) score -= 1; });
    if (!best || score > best.score) best = { key: k, score };
  }
  return best?.key;
}

const words = (s: string) => new Set(s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2));

/** Knowledge search for a query that was not recorded: reuse the recorded query sharing most words. */
async function search(q: string) {
  const keys = (await loadIndex()).filter((k) => k.startsWith("GET /knowledge/search?"));
  const want = words(q);
  let best: [string, number] = ["", 0];
  for (const k of keys) {
    const rq = new URLSearchParams(k.split("?")[1]).get("q") ?? "";
    const n = [...words(rq)].filter((w) => want.has(w)).length;
    if (n > best[1]) best = [k, n];
  }
  return best[1] ? file(best[0]) : [];
}

type Msg = { id: string; role: string; content: string; citations: Json[]; meta: Record<string, Json>; created_at: string };
const chats = new Map<string, Msg[]>();
let seq = 0;

async function agentReply(content: string): Promise<Msg> {
  const recorded = (await file(replyKey(content))) as Msg | undefined;
  const now = new Date().toISOString();
  if (recorded) return { ...recorded, id: `demo-a-${++seq}`, created_at: now };
  return {
    id: `demo-a-${++seq}`, role: "assistant", created_at: now, citations: [],
    content: "This live demo has no model behind it, so I replay the agent's recorded replies to the sample questions. " +
      "Try one of them, or run RAYZA CRM locally to ask anything in English, Arabic or Persian.",
    meta: { tools: [], grounded: false, language: "en", retrieved: 0, latency_ms: 0, needs_human: false },
  };
}

async function handle(method: string, url: string, body: string | undefined): Promise<Response> {
  await delay(method === "GET" ? 120 : 250);
  const path = url.split("?")[0];
  const data = body ? JSON.parse(body) : undefined;

  if (path === "/auth/login" || path === "/auth/signup") return reply(200, { access_token: "demo" });

  // Conversations: playground (dashboard) and widget (public) share one in-memory store.
  if (method === "POST" && (path === "/conversations" || /^\/public\/[^/]+\/conversations$/.test(path))) {
    const id = `demo-${++seq}`;
    chats.set(id, []);
    const me = (await file("GET /auth/me")) as { tenant_name?: string } | undefined;
    return reply(201, path === "/conversations"
      ? { id, channel: "web", status: "bot", created_at: new Date().toISOString() }
      : { conversation_id: id, visitor_token: "demo", business_name: me?.tenant_name ?? "Noor Home Store" });
  }
  const conv = path.match(/^(?:\/public)?\/conversations\/([^/]+)\/messages$/);
  if (conv && conv[1].startsWith("demo-")) {
    // The widget keeps its session in localStorage, so a reload can name a thread this page never saw.
    if (!chats.has(conv[1])) chats.set(conv[1], []);
    const log = chats.get(conv[1])!;
    if (method === "GET") return reply(200, log);
    const content = String(data?.content ?? "");
    log.push({ id: `demo-u-${++seq}`, role: "user", content, citations: [], meta: {}, created_at: new Date().toISOString() });
    await delay(700);
    const a = await agentReply(content);
    log.push(a);
    return reply(200, a);
  }

  if (method !== "GET") return reply(403, { error: { message: READ_ONLY_MSG } });
  if (path === "/knowledge/search") {
    const key = demoKey("GET", url);
    return reply(200, (await file(key)) ?? (await search(new URLSearchParams(url.split("?")[1]).get("q") ?? "")));
  }

  const key = demoKey("GET", url);
  const exact = await file(key);
  if (exact !== undefined) return reply(200, exact);
  const qs = new URLSearchParams(url.split("?")[1] ?? "");
  const q = qs.get("q");
  if (q) {
    qs.delete("q");
    const base = await file(demoKey("GET", `${path}?${qs.toString()}`));
    if (Array.isArray(base)) return reply(200, base.filter((r) => JSON.stringify(r).toLowerCase().includes(q.toLowerCase())));
  }
  const near = nearest(await loadIndex(), key);
  console.info(`[demo] ${key} is not in the snapshot; serving ${near ?? "nothing"}`);
  return near ? reply(200, await file(near)) : reply(404, { error: { message: "Not part of the recorded demo snapshot" } });
}

/** Route every request for `${apiUrl}/api/v1/*` to the snapshot. Idempotent; no-op outside demo builds. */
export function installDemo(apiUrl: string) {
  if (!IS_DEMO || typeof window === "undefined" || realFetch) return;
  const real = window.fetch.bind(window);
  realFetch = real;
  if (!localStorage.getItem("rayza.token")) localStorage.setItem("rayza.token", "demo");
  const prefix = `${apiUrl}/api/v1`;
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith(prefix)) return real(input, init);
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    return handle(method, url.slice(prefix.length), typeof init?.body === "string" ? init.body : undefined);
  };
}
