"""Deterministic, offline providers for tests, CI and key-less local demos."""

import hashlib
import math
import re

from app.llm.ports import GroundedAnswer, LeadScore, ToolCall, ToolSpec

_TOKEN = re.compile(r"\w+", re.UNICODE)
_ORDER_REF = re.compile(r"#?\b([A-Z]{2,4}-?\d{3,})\b", re.I)
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_PHONE = re.compile(r"\+?\d[\d ]{7,}\d")


_HUMAN = re.compile(r"manager|human|real person|speak to|talk to|مدير|موظف|اپراتور|مدیر", re.I)
_STOP = {
    "the",
    "a",
    "an",
    "is",
    "are",
    "do",
    "you",
    "your",
    "i",
    "my",
    "to",
    "of",
    "in",
    "and",
    "what",
    "how",
    "can",
    "for",
    "it",
    "me",
    "on",
    "please",
    "هل",
    "في",
    "من",
    "به",
    "از",
}


def _stem(t: str) -> str:
    for suffix in ("es", "ed", "s"):
        if t.isascii() and len(t) > 4 and t.endswith(suffix) and not t.endswith("ss"):
            return t[: -len(suffix)]
    return t


def _tokens(text: str) -> set[str]:
    text = re.sub(r"[\u064B-\u0652]", "", text.lower())  # Arabic diacritics
    return {_stem(t) for t in _TOKEN.findall(text) if t not in _STOP and len(t) > 1}


def _language(text: str) -> str:
    if re.search(r"[پچژگک]|ی", text):
        return "fa"
    if re.search(r"[\u0600-\u06FF]", text):
        return "ar"
    return "en"


def _parse_sources(prompt: str) -> list[tuple[int, str]]:
    block = prompt.split("<sources>", 1)[-1].split("</sources>", 1)[0]
    return [
        (int(n), t.strip())
        for n, t in re.findall(r"^\[(\d+)\] (.*?)(?=^\[\d+\] |\Z)", block, re.S | re.M)
    ]


def _sentences(text: str) -> list[str]:
    lines = [ln.strip() for ln in text.splitlines() if ln.strip() and not ln.startswith("#")]
    return [s.strip() for ln in lines for s in re.split(r"(?<=[.!?؟])\s+", ln) if s.strip()]


def _tool_reply(text: str) -> str | None:
    fields = dict(re.findall(r"(\w+): ([^,]+)", text.split(":", 1)[-1]))
    if text.startswith("Tool get_order_status result") and fields.get("found") == "True":
        return (
            f"Your order {fields.get('order_ref')} is {fields.get('status')}. "
            f"Estimated delivery: {fields.get('eta')}."
        )
    if text.startswith("Tool create_ticket result"):
        return (
            f"I'm sorry about that. I've opened a {fields.get('priority', 'normal')} priority "
            f"ticket ({fields.get('ticket_id')}) and our team will contact you shortly."
        )
    if text.startswith("Tool capture_lead result"):
        return "Thanks! I've saved your details and our sales team will get back to you shortly."
    return None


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
        question = prompt.rsplit("Customer:", 1)[-1].strip()
        lang = _language(question)
        if _HUMAN.search(question):
            return GroundedAnswer(answer="", answerable=False, needs_human=True, language=lang)
        sources = _parse_sources(prompt)
        for i, text in sources:  # tool results first: they are the most specific evidence
            if text.startswith("Tool ") and (reply := _tool_reply(text)):
                return GroundedAnswer(
                    answer=reply, cited_sources=[i], answerable=True, language=lang
                )
        q_tokens = _tokens(question)
        best: tuple[int, int, str] = (0, 0, "")
        for i, text in sources:
            for sent in _sentences(text):
                score = len(q_tokens & _tokens(sent))
                if score > best[0]:
                    best = (score, i, sent)
        if best[0] == 0:
            return GroundedAnswer(answer="", answerable=False, language=lang)
        return GroundedAnswer(
            answer=best[2], cited_sources=[best[1]], answerable=True, language=lang
        )

    async def score_lead(self, transcript: str) -> LeadScore:
        hot = len(re.findall(r"price|buy|order|quote|deliver|كم|سعر|قیمت|خرید", transcript, re.I))
        score = min(100, 20 + hot * 20)
        return LeadScore(
            score=score,
            stage="qualified" if score >= 60 else "new",
            summary=next(
                (
                    ln.split(":", 1)[1].strip()[:160]
                    for ln in transcript.splitlines()
                    if ln.startswith("user:")
                ),
                "",
            ),
            next_action="Send a quote" if score >= 60 else "Follow up in 2 days",
        )
