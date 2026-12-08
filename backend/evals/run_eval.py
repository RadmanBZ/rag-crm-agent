"""Offline evaluation of the RAG pipeline against a real model.

Usage (needs DATABASE_URL with pgvector and GEMINI_API_KEY):
    uv run python -m evals.run_eval            # prints a Markdown report
Metrics:
    accuracy           answerable questions answered with an expected fact
    citation_rate      grounded answers that cite at least one real source
    refusal_accuracy   unanswerable questions correctly handed off (no made-up answer)
    language_match     reply language equals question language
    latency p50/p95    retrieval + generation, per question
"""

import asyncio
import json
import statistics
import uuid
from pathlib import Path

from app.db.models import Document, Tenant
from app.db.session import system_session, tenant_session
from app.llm.factory import get_chat_model, get_embeddings
from app.modules.chat.service import reply, start_conversation
from app.modules.knowledge.service import ingest

HERE = Path(__file__).parent


async def _setup_tenant() -> uuid.UUID:
    tid = uuid.uuid4()
    async with system_session() as s:
        s.add(
            Tenant(
                id=tid,
                name="Noor Home Store",
                slug=f"eval-{tid.hex[:8]}",
                widget_key=f"pk_eval_{tid.hex}",
            )
        )
    for path in sorted((HERE / "kb").glob("*.md")):
        did = uuid.uuid4()
        async with tenant_session(tid) as s:
            s.add(
                Document(
                    id=did,
                    tenant_id=tid,
                    title=path.name,
                    mime_type="text/markdown",
                    status="pending",
                    chunk_count=0,
                )
            )
        await ingest(tid, did, path.read_bytes(), "text/markdown", get_embeddings())
    return tid


async def main() -> None:
    tid = await _setup_tenant()
    cases = [json.loads(line) for line in (HERE / "dataset.jsonl").read_text().splitlines()]
    rows, latencies = [], []
    for case in cases:
        conv = await start_conversation(tid, "web")
        msg = await reply(tid, conv.id, case["question"], get_embeddings(), get_chat_model())
        meta = msg.meta
        latencies.append(meta["latency_ms"])
        if case["answerable"]:
            ok = meta["grounded"] and any(
                e.lower() in msg.content.lower() for e in case["expect_any"]
            )
        else:
            ok = not meta["grounded"] and meta["needs_human"]
        rows.append(
            {
                **case,
                "ok": ok,
                "grounded": meta["grounded"],
                "cited": bool(msg.citations),
                "lang_out": meta.get("language"),
                "answer": msg.content,
            }
        )

    ans = [r for r in rows if r["answerable"]]
    unans = [r for r in rows if not r["answerable"]]
    grounded = [r for r in rows if r["grounded"]]
    q = statistics.quantiles(latencies, n=20)
    print("| Metric | Value |\n|---|---|")
    print(f"| Accuracy (answerable, n={len(ans)}) | {sum(r['ok'] for r in ans) / len(ans):.0%} |")
    print(
        f"| Refusal accuracy (unanswerable, n={len(unans)}) | "
        f"{sum(r['ok'] for r in unans) / len(unans):.0%} |"
    )
    print(
        f"| Citation rate (grounded answers) | "
        f"{sum(r['cited'] for r in grounded) / max(len(grounded), 1):.0%} |"
    )
    print(f"| Language match | {sum(r['lang_out'] == r['lang'] for r in rows) / len(rows):.0%} |")
    print(f"| Latency p50 / p95 | {statistics.median(latencies):.0f} ms / {q[18]:.0f} ms |")
    print("\nFailures:")
    for r in rows:
        if not r["ok"]:
            print(f"- {r['id']}: {r['question']} -> {r['answer'][:120]!r}")


if __name__ == "__main__":
    asyncio.run(main())
