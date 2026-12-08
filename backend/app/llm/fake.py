"""Deterministic, offline providers for tests, CI and key-less local demos."""

import hashlib
import math
import re

from app.llm.ports import GroundedAnswer, LeadScore, ToolCall, ToolSpec

_TOKEN = re.compile(r"\w+", re.UNICODE)
_ORDER_REF = re.compile(r"#?\b([A-Z]{2,4}-?\d{3,})\b", re.I)
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_PHONE = re.compile(r"\+?\d[\d ]{7,}\d")


class FakeEmbeddings:
    """Bag-of-words hashing embedding: similar texts get similar vectors, no network needed."""

    def __init__(self, dim: int = 768) -> None:
        self.dim = dim

    def _vec(self, text: str) -> list[float]:
        v = [0.0] * self.dim
        for tok in _TOKEN.findall(text.lower()):
            h = int.from_bytes(hashlib.blake2b(tok.encode(), digest_size=8).digest(), "big")
            v[h % self.dim] += 1.0 if (h >> 63) & 1 else -1.0
        norm = math.sqrt(sum(x * x for x in v)) or 1.0
        return [x / norm for x in v]

    async def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._vec(t) for t in texts]

    async def embed_query(self, text: str) -> list[float]:
        return self._vec(text)


class FakeChatModel:
    """Rule-based stand-in: keyword tool routing, extractive answers, heuristic lead scores."""

    async def plan_tools(self, system: str, prompt: str, tools: list[ToolSpec]) -> list[ToolCall]:
        names = {t.name for t in tools}
        msg = prompt.rsplit("Customer:", 1)[-1]
        calls: list[ToolCall] = []
        if "get_order_status" in names and (m := _ORDER_REF.search(msg)):
            calls.append(ToolCall(name="get_order_status", args={"order_ref": m.group(1)}))
        contact = _EMAIL.search(msg) or _PHONE.search(msg)
        if "capture_lead" in names and contact:
            key = "email" if "@" in contact.group(0) else "phone"
            calls.append(
                ToolCall(
                    name="capture_lead", args={key: contact.group(0), "interest": msg.strip()[:200]}
                )
            )
        if "create_ticket" in names and re.search(r"broken|damaged|complain", msg, re.I):
            calls.append(
                ToolCall(
                    name="create_ticket", args={"subject": msg.strip()[:120], "priority": "high"}
                )
            )
        return calls

    async def grounded_answer(self, system: str, prompt: str) -> GroundedAnswer:
        m = re.search(r"\[1\]\s*(.+?)(?:\n\[2\]|\n</sources>)", prompt, re.S)
        if not m:
            return GroundedAnswer(answer="", answerable=False, language="en")
        return GroundedAnswer(
            answer=m.group(1).strip()[:400], cited_sources=[1], answerable=True, language="en"
        )

    async def score_lead(self, transcript: str) -> LeadScore:
        hot = len(re.findall(r"price|buy|order|quote|deliver|كم|سعر|قیمت|خرید", transcript, re.I))
        score = min(100, 20 + hot * 20)
        return LeadScore(
            score=score,
            stage="qualified" if score >= 60 else "new",
            summary=transcript.strip().splitlines()[-1][:160] if transcript.strip() else "",
            next_action="Send a quote" if score >= 60 else "Follow up in 2 days",
        )
