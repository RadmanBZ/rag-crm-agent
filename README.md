# RAYZA CRM · AI Support & Sales Agent

**Multi-tenant, multilingual (EN / AR / FA) AI agent for customer support and sales.**
A business uploads its documents; the agent answers customers through an embeddable website chat
with cited sources, hands off to a human when it is unsure, and turns conversations into CRM leads.

[![Live demo](https://img.shields.io/badge/%E2%96%B6%20Live%20demo-open%20in%20browser-1d4ed8?style=for-the-badge)](https://radmanbz.github.io/rag-crm-agent/overview/)

[![CI](https://github.com/RadmanBZ/rag-crm-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/RadmanBZ/rag-crm-agent/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/python-3.12-blue)
![License](https://img.shields.io/badge/license-AGPL--3.0-green)

> **Status:** feature-complete MVP, runs locally with one command and is deploy-ready for Render
> (`render.yaml`). **[Live demo](https://radmanbz.github.io/rag-crm-agent/overview/)** on GitHub Pages, read-only, with
> the real embeddable widget working against recorded agent replies (see [How the live demo works](#how-the-live-demo-works)). WhatsApp/Instagram channels are designed for (channel field,
> conversation model) but not implemented; see the [roadmap](#roadmap).

## Screens

<p align="center"><img src="docs/media/0-hero.png" alt="RAYZA CRM on laptop and phone" width="100%"></p>

### Laptop

| Overview | Analytics |
|---|---|
| ![Overview](docs/media/1-overview.png) | ![Analytics](docs/media/2-analytics.png) |
| **Inbox with human hand-off** | **Pipeline (drag and drop)** |
| ![Inbox](docs/media/3-inbox.png) | ![Pipeline](docs/media/4-pipeline.png) |
| **Playground with answer inspector** | **Contact with AI lead score** |
| ![Playground](docs/media/5-playground.png) | ![Contact](docs/media/6-contacts.png) |
| **Knowledge base and retrieval test** | **Website widget install and preview** |
| ![Knowledge](docs/media/7-knowledge.png) | ![Widget](docs/media/8-widget.png) |

### Phone

Every screen is built for phones too: a floating bottom tab bar, a full-screen page launcher,
stacked cards instead of wide tables, swipeable pipeline columns and bottom-sheet contact details.

<p align="center"><img src="docs/media/9-mobile.png" alt="Mobile: overview, analytics, inbox thread, page launcher and playground" width="100%"></p>

<sub>Recorded with the deterministic offline model (`LLM_PROVIDER=fake`) and the demo seed
(`seed_demo.py --spread-days 60`), so answers are extracted sentences. With Gemini, answers are
generated in the customer's language.</sub>

## Dashboard

| Area | What you get |
|---|---|
| **Overview** | AI resolution ring, KPI tiles with sparklines and period deltas, daily answered vs. handed-off trend, language mix, sales funnel, agent tool usage, most cited sources, live hand-off queue |
| **Analytics** | 7 / 30 / 90-day ranges: volume, answer quality rings, average and p95 latency, weekday × hour heatmap in the viewer's time zone, lead score distribution, conversation status, ticket priority, citation leaderboard |
| **Conversations** | Inbox with search, status filters and deep links; playground with a per-reply inspector (grounding, tools, language, latency, passages read) |
| **Sales** | Drag-and-drop pipeline with win rate and average deal, contacts with AI score rings and next steps, tickets with resolve / reopen |
| **Agent** | Knowledge base with drag-and-drop upload and retrieval tester, website widget with colour picker, live install on the page and phone preview, settings |
| **UX** | Light sky theme with navy gradients, layered 3D cards with pointer tilt, brand splash, skeleton loading, animated counters and charts, page transitions, ⌘K page launcher, reduced-motion support |
| **Languages** | Dashboard in English and Persian (فارسی) with a full right-to-left layout on laptop and mobile, Vazirmatn font, one-tap EN / فا switch that remembers your choice, Western digits in both |

## Why this exists

Small and mid-size businesses in the Gulf get most customer questions over WhatsApp and Instagram,
in Arabic, English and Persian. Generic chatbots either hallucinate prices and policies or need
a developer to configure. This project aims to be the opposite: answers only from the business's
own documents, every answer traceable to a source, and a clean hand-off to a person.

## Architecture

```mermaid
flowchart LR
  subgraph Channels
    W[Web widget]
    WA[WhatsApp · planned]
    IG[Instagram · planned]
  end
  Channels --> API[FastAPI<br/>modular monolith]
  API --> KB[Knowledge module<br/>extract · chunk · embed]
  API --> CH[Chat module<br/>plan · act · retrieve · cite]
  CH --> T[Agent tools<br/>orders · tickets · leads]
  T --> CRM[CRM<br/>contacts · deals · AI scoring]
  KB --> PG[(Postgres + pgvector<br/>Row-Level Security)]
  CH --> PG
  CRM --> PG
  KB & CH --> LLM{{LLM port}}
  LLM --> G[Gemini adapter]
  LLM --> F[Fake adapter<br/>tests / offline]
  CH -- unsure / asked for a person --> H[Human inbox]
```

**Request path for a customer message**

1. Store the message (tenant-scoped transaction). If a human owns the thread, the bot stays quiet.
2. **Plan:** one function-calling request picks tools: `get_order_status`, `create_ticket`,
   `capture_lead`.
3. **Act:** tools run under RLS, each in a savepoint; bad arguments become readable errors.
4. Retrieve the top-k knowledge chunks by cosine similarity (HNSW index).
5. **Answer:** tool results + chunks become numbered sources. The model returns a **typed**
   `GroundedAnswer`: answer, cited source numbers, `answerable`, `needs_human`, language.
6. Citations are validated against the real sources; invented ones are dropped.
   No valid citation → localized hand-off message, conversation moves to the human inbox.
7. LLM calls run **outside** DB transactions, so slow models never hold connections.
   Worst case is exactly two LLM calls per message ([ADR 0004](docs/adr/0004-plan-act-answer-agent.md)).

## Engineering decisions

| Decision | Why | ADR |
|---|---|---|
| Tenant isolation in the database (RLS + `SET LOCAL ROLE`) | A forgotten `WHERE` must not leak data. Tests run unfiltered queries to prove it. | [0002](docs/adr/0002-tenant-isolation-with-rls.md) |
| LLM behind a port, deterministic fake for CI | Providers change; CI must be free and repeatable. | [0003](docs/adr/0003-llm-provider-port.md) |
| Structured output + citation validation | The model's word is not trusted for sources. | [0003](docs/adr/0003-llm-provider-port.md) |
| Modular monolith | One deploy, clear module boundaries, extractable later. | [0001](docs/adr/0001-modular-monolith.md) |
| Fixed "plan, act, answer" agent | Bounded latency and cost; tool output is cited like a document. | [0004](docs/adr/0004-plan-act-answer-agent.md) |
| AI may only move deals forward | Won/lost stay human decisions; AI scoring never closes a deal. | - |
| Per-conversation visitor tokens | Widget visitors can only read their own thread; dashboard JWTs are rejected. | - |
| Idempotent order sync (`PUT /crm/orders`) | Store/ERP can re-send the same batch safely (upsert on tenant + ref). | - |
| Multilingual chunking | Sentence splitting understands `؟` and `۔`, keeps ZWNJ. | - |
| Constant-time login failure | Unknown emails cost the same as wrong passwords (no user enumeration). | - |

## How the live demo works

The [live demo](https://radmanbz.github.io/rag-crm-agent/overview/) is free to host because it has no server.
`NEXT_PUBLIC_DEMO=1` installs a fetch interceptor under `window.fetch` that answers the API from a snapshot
recorded from the real service (`frontend/src/lib/demo.ts`):

- the dashboard reads from the snapshot (analytics, inbox threads, contacts, pipeline, tickets, knowledge);
- the playground and the **real `widget.js`** hold conversations in memory and replay the agent's recorded
  replies, with citations, tools, language and grounding, for the sample questions in EN, AR and FA;
- writes are refused with a clear read-only message.

Nothing about the product code is forked for the demo: the same UI is built with a demo flag, and a small
adapter at the API boundary answers from the snapshot. To refresh it, run the stack locally with the seed and
`cd frontend && npm run demo:record`, which signs in, crawls every page, tab and linked record in a real browser and writes
`frontend/public/demo-data`. The [Live demo workflow](.github/workflows/pages.yml) builds and deploys it on every push to `main`.

## Project layout

```
backend/
  app/
    core/        config, security (JWT, argon2), errors, logging
    db/          models, tenant-scoped sessions
    llm/         ports.py (interfaces), gemini.py, fake.py
    modules/
      auth/      signup (tenant + owner), login, me
      knowledge/ upload, extract (PDF/MD/TXT), chunk, embed, search
      chat/      conversations, plan-act-answer pipeline, hand-off
      agent/     tool registry: order status, tickets, lead capture
      crm/       contacts, deals pipeline, AI lead scoring, tickets, order sync
      inbox/     human queue, agent replies, return-to-bot
      widget/    public chat API for the embeddable widget (visitor tokens, rate limits)
      analytics/ dashboard KPIs, daily series and breakdowns (SQL aggregates under RLS)
  migrations/    Alembic (schema + RLS policies)
  tests/
    unit/        chunking, prompting, citations, security
    integration/ real Postgres + pgvector: isolation, RAG, tools, CRM, inbox, widget
frontend/        Next.js 16 dashboard (static export, Tailwind 4, motion, Recharts) + widget.js
docs/adr/        architecture decision records
```

## Run it locally

```bash
cp backend/.env.example backend/.env   # add GEMINI_API_KEY, or set LLM_PROVIDER=fake
docker compose up --build
open http://localhost:8000/docs        # interactive API docs

cd frontend && npm ci && npm run dev   # dashboard on http://localhost:3000
cd backend && uv run python scripts/seed_demo.py --spread-days 60   # demo workspace, 60 days of history
# log in at http://localhost:3000/login with demo@example.com / demo-password-123
```

No API key? Set `LLM_PROVIDER=fake` and `RETRIEVAL_MIN_SCORE=0` to run the whole product offline
with the deterministic model used in CI.

Tests (integration tests need a Postgres with pgvector in `DATABASE_URL`):

```bash
cd backend
uv sync
uv run pytest -q
```

## API overview

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/auth/signup` | Create a workspace (tenant) and its owner |
| POST | `/api/v1/auth/login` | Get a JWT |
| POST | `/api/v1/knowledge/documents` | Upload PDF / Markdown / text (ingested in the background) |
| GET | `/api/v1/knowledge/search?q=` | See exactly what the agent would retrieve |
| POST | `/api/v1/conversations` | Start a conversation |
| POST | `/api/v1/conversations/{id}/messages` | Send a message, get a grounded, cited reply |
| GET | `/api/v1/inbox?status=human` | Human hand-off queue with last message |
| POST | `/api/v1/inbox/{id}/reply` | Reply as a person (assigns the conversation) |
| POST | `/api/v1/inbox/{id}/status` | Return to bot, keep with human, or close |
| GET | `/api/v1/crm/contacts` · `/pipeline` · `/deals` · `/tickets` | CRM views |
| POST | `/api/v1/crm/contacts/{id}/score` | AI lead score, summary and next action |
| GET | `/api/v1/analytics/overview?days=30&tz=Asia/Muscat` | Dashboard KPIs, daily series, heatmap and breakdowns |
| PUT | `/api/v1/crm/orders` | Idempotent order sync from a store or ERP |
| POST | `/api/v1/public/{widget_key}/conversations` | Widget: start a visitor conversation |
| POST | `/api/v1/public/conversations/{id}/messages` | Widget: send a message (visitor token) |

## Roadmap

- [x] Multi-tenant core with Postgres RLS
- [x] Knowledge base: PDF/MD/TXT ingestion, multilingual chunking, pgvector HNSW search
- [x] Grounded answers with validated citations and human hand-off
- [x] CI: lint, strict typing, unit + integration tests on real Postgres, Docker build
- [x] Evaluation set (EN/AR/FA) and report runner (`backend/evals`)
- [x] Agent tools: order status, ticket creation, lead capture (Gemini function calling)
- [x] Human inbox: hand-off queue, agent replies, return to bot
- [x] CRM: contacts, deal pipeline, AI lead scoring, tickets, idempotent order sync
- [x] Public widget API with per-conversation visitor tokens and rate limiting
- [ ] Evaluation results against the real model published here
- [x] Next.js dashboard: 10 screens (overview, analytics, inbox, playground, pipeline, contacts,
      tickets, knowledge, widget, settings), mobile-first navigation, charts and motion
- [x] Embeddable chat widget (Shadow DOM, RTL-aware, no dependencies)
- [ ] WhatsApp Cloud API and Instagram channels (signed, idempotent webhooks)
- [x] Public read-only live demo (GitHub Pages)
- [ ] Full public deployment with a live model (Render blueprint is ready)
- [ ] Redis-backed rate limiting and job queue for multi-instance deploys
      (today: in-process token bucket and FastAPI background tasks, fine for a single instance)

## License

AGPL-3.0. Commercial licensing is available; contact me via the profile.
