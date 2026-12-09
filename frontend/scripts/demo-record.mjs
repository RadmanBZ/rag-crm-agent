#!/usr/bin/env node
/**
 * Records the static live-demo snapshot (public/demo-data) from a running stack.
 *
 *   API on :8000 seeded with `scripts/seed_demo.py --spread-days 45`, dashboard on :3000 (`npm run dev`):
 *   node scripts/demo-record.mjs [--api http://localhost:8000] [--web http://localhost:3000]
 *
 * 1. Sends each sample question through the real chat pipeline and keeps the agent's reply.
 * 2. Crawls every dashboard page in a real browser, clicking every segmented control.
 * 3. Fetches what the UI opens on click: contact drawers, inbox threads, ticket and analytics filters,
 *    knowledge searches.
 * Keys and FNV-1a file names match src/lib/demo.ts.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const arg = (n, d) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : d);
const API = arg('--api', 'http://localhost:8000');
const WEB = arg('--web', 'http://localhost:3000');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'demo-data');

const PAGES = ['/overview', '/analytics', '/inbox', '/playground', '/pipeline', '/contacts', '/tickets', '/knowledge', '/widget', '/settings'];
const SAMPLES = ['What is your return policy?', 'Where is my order NH-1042?', 'How much is the Oslo 3-seat sofa?', 'هل التوصيل مجاني داخل مسقط؟',
  'قیمت مبل چنده؟ ایمیلم sara@example.com', 'My table arrived damaged!',
  // also answered in the demo, for visitors who type their own variations
  'Do you deliver to Salalah?', 'Where is my order NH-1043?', 'How long is the warranty?', 'Can I pay cash on delivery?'];
const SEARCHES = ['return policy', 'delivery fee', 'warranty', 'sofa price', 'payment methods', 'assembly', 'damaged item', 'opening hours'];

function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
function key(method, url) {
  const [path, qs = ''] = url.split('?');
  const params = [...new URLSearchParams(qs)].filter(([k, v]) => v !== '' && k !== 'tz').sort(([a], [b]) => a.localeCompare(b));
  return `${method} ${path}${params.length ? `?${new URLSearchParams(params).toString()}` : ''}`;
}

const store = new Map();
const { access_token: token } = await (await fetch(`${API}/api/v1/auth/login`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'demo@example.com', password: 'demo-password-123' }),
})).json();
async function call(path, method = 'GET', body) {
  const r = await fetch(`${API}/api/v1${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error(`${method} ${path} -> ${r.status}`);
  return r.status === 204 ? null : r.json();
}
const get = async (path) => store.set(key('GET', path), await call(path));

for (const q of SAMPLES) {
  const conv = await call('/conversations', 'POST', { channel: 'web' });
  store.set(`REPLY ${q.trim().toLowerCase()}`, await call(`/conversations/${conv.id}/messages`, 'POST', { content: q }));
}
console.log(`replies: ${SAMPLES.length}`);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
ctx.on('response', async (res) => {
  if (!res.url().startsWith(`${API}/api/v1/`) || res.request().method() !== 'GET' || !res.ok()) return;
  try { store.set(key('GET', res.url().slice(`${API}/api/v1`.length)), await res.json()); } catch { /* aborted */ }
});
const page = await ctx.newPage();
await page.goto(`${WEB}/login/`);
await page.evaluate((t) => localStorage.setItem('rayza.token', t), token);
for (const p of PAGES) {
  await page.goto(`${WEB}${p}/`);
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(500);
  const seg = page.locator('div.inline-flex.rounded-xl > button:visible');
  const n = await seg.count();
  for (let i = 0; i < n; i++) { await seg.nth(i).click().catch(() => {}); await page.waitForTimeout(700); }
  console.log(`${p} (${n} options)`);
}
await browser.close();

await get('/auth/me');
for (const d of [7, 30, 90]) await get(`/analytics/overview?days=${d}`);
for (const s of ['', 'open', 'resolved']) await get(`/crm/tickets${s ? `?status=${s}` : ''}`);
for (const s of ['bot', 'human', 'closed']) await get(`/inbox?limit=100&status=${s}`);
await get('/inbox?limit=100');
await get('/inbox?limit=200');
for (const c of await call("/inbox?limit=200")) await get(`/conversations/${c.conversation_id}/messages`);
for (const c of await call('/crm/contacts')) await get(`/crm/contacts/${c.id}`);
await get('/crm/contacts');
for (const q of SEARCHES) await get(`/knowledge/search?q=${encodeURIComponent(q)}`);

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
for (const [k, json] of store) await writeFile(join(OUT, `${hash(k)}.json`), JSON.stringify(json));
await writeFile(join(OUT, 'index.json'), JSON.stringify([...store.keys()].sort()));
console.log(`wrote ${store.size} responses to ${OUT}`);
