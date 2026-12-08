"""Deterministic, offline providers for tests, CI and key-less local demos."""

import hashlib
import math
import re

from app.llm.ports import GroundedAnswer

_TOKEN = re.compile(r"\w+", re.UNICODE)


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
    """Answers with the first source verbatim, or declines when there is none."""

    async def grounded_answer(self, system: str, prompt: str) -> GroundedAnswer:
        m = re.search(r"\[1\]\s*(.+?)(?:\n\[2\]|\n</sources>)", prompt, re.S)
        if not m:
            return GroundedAnswer(answer="", answerable=False, language="en")
        return GroundedAnswer(
            answer=m.group(1).strip()[:400], cited_sources=[1], answerable=True, language="en"
        )
