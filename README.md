# RAG CRM Agent

**Multi-tenant, multilingual (EN / AR / FA) AI agent for customer support and sales.**
A business uploads its documents; the agent answers customers on web chat, WhatsApp and Instagram
with cited sources, hands off to a human when it is unsure, and turns conversations into CRM leads.

[![CI](https://github.com/RadmanBZ/rag-crm-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/RadmanBZ/rag-crm-agent/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/python-3.12-blue)
![License](https://img.shields.io/badge/license-AGPL--3.0-green)

> **Status:** active development. The backend core (tenancy, knowledge base, grounded RAG,
> human hand-off) is done and tested. Agent tools, CRM, channels and the web app are in progress;
> see the [roadmap](#roadmap).

## Why this exists

Small and mid-size businesses in the Gulf get most customer questions over WhatsApp and Instagram,
in Arabic, English and Persian. Generic chatbots either hallucinate prices and policies or need
a developer to configure. This project aims to be the opposite: answers only from the business's
own documents, every answer traceable to a source, and a clean hand-off to a person.

## Architecture

```mermaid
flowchart LR
  subgraph Channels
    W[Web widget] & WA[WhatsApp] & IG[Instagram]
  end
  Channels --> API[FastAPI<br/>modular monolith]
  API --> KB[Knowledge module<br/>extract · chunk · embed]
  API --> CH[Chat module<br/>retrieve · ground · cite]
  KB --> PG[(Postgres + pgvector<br/>Row-Level Security)]
  CH --> PG
  KB & CH --> LLM{{LLM port}}
  LLM --> G[Gemini adapter]
  LLM --> F[Fake adapter<br/>tests / offline]
  CH -- unsure / asked for a person --> H[Human inbox]
```

**Request path for a customer message**

1. Store the message (tenant-scoped transaction).
2. Embed the question, retrieve the top-k chunks by cosine similarity (HNSW index).
3. Ask the model for a **typed** `GroundedAnswer` (structured output): answer, cited source
   numbers, `answerable`, `needs_human`, detected language.
4. Validate citations against what was actually retrieved; drop invented ones.
5. No valid citation → reply with a localized hand-off message and route to a human.
6. The LLM call runs **outside** any DB transaction, so slow models never hold connections.

## Engineering decisions

| Decision | Why | ADR |
|---|---|---|
| Tenant isolation in the database (RLS + `SET LOCAL ROLE`) | A forgotten `WHERE` must not leak data. Tests run unfiltered queries to prove it. | [0002](docs/adr/0002-tenant-isolation-with-rls.md) |
| LLM behind a port, deterministic fake for CI | Providers change; CI must be free and repeatable. | [0003](docs/adr/0003-llm-provider-port.md) |
| Structured output + citation validation | The model's word is not trusted for sources. | [0003](docs/adr/0003-llm-provider-port.md) |
| Modular monolith | One deploy, clear module boundaries, extractable later. | [0001](docs/adr/0001-modular-monolith.md) |
| Multilingual chunking | Sentence splitting understands `؟` and `۔`, keeps ZWNJ. | - |
| Constant-time login failure | Unknown emails cost the same as wrong passwords (no user enumeration). | - |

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
      chat/      conversations, grounded replies, hand-off
  migrations/    Alembic (schema + RLS policies)
  tests/
    unit/        chunking, prompting, citations, security
    integration/ real Postgres + pgvector: isolation, RAG flow, auth
docs/adr/        architecture decision records
```

## Run it locally

```bash
cp backend/.env.example backend/.env   # add GEMINI_API_KEY, or set LLM_PROVIDER=fake
docker compose up --build
open http://localhost:8000/docs        # interactive API docs
```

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

## Roadmap

- [x] Multi-tenant core with Postgres RLS
- [x] Knowledge base: PDF/MD/TXT ingestion, multilingual chunking, pgvector HNSW search
- [x] Grounded answers with validated citations and human hand-off
- [x] CI: lint, strict typing, unit + integration tests on real Postgres, Docker build
- [ ] Evaluation set (EN/AR/FA) with accuracy, citation precision and latency reported here
- [ ] Agent tools: order status, booking, ticket creation (Gemini function calling)
- [ ] Shared inbox for human agents (live updates)
- [ ] CRM: contacts, deal pipeline, AI lead scoring
- [ ] Channels: embeddable web widget, WhatsApp Cloud API, Instagram (signed webhooks)
- [ ] Next.js dashboard and live demo on Render

## License

AGPL-3.0. Commercial licensing is available; contact me via the profile.
