# Dashboard (Next.js)

Client-side dashboard for the agent platform, exported as static files (`output: "export"`)
so it is served from a CDN with no server to cold-start.

| Page | What it does |
|---|---|
| `/overview` | Hand-off queue size, open tickets, pipeline value, widget embed snippet |
| `/inbox` | Human hand-off queue, full transcript with citations and tool badges, reply as a person |
| `/crm` | Drag-and-drop deal pipeline, contact drawer with AI lead score and next step, tickets |
| `/knowledge` | Upload PDF/MD/TXT, ingestion status, retrieval tester ("what would the agent read?") |
| `/playground` | Chat as a customer with debug badges: grounded, language, latency, tools |
| `public/widget.js` | Dependency-free embeddable chat (Shadow DOM, RTL-aware, polls for human replies) |

```bash
npm ci
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev
```

Stack: Next.js 16 (App Router), React 19, TanStack Query (polling, optimistic updates),
Tailwind CSS 4, TypeScript strict.
