import uuid

from app.llm.ports import GroundedAnswer
from app.modules.chat.prompting import Source, build_prompt, fallback_text, resolve_citations
from app.modules.knowledge.schemas import RetrievedChunk


def _chunk(text: str) -> Source:
    return Source.from_chunk(
        RetrievedChunk(
            chunk_id=uuid.uuid4(),
            document_id=uuid.uuid4(),
            document_title="FAQ",
            content=text,
            score=0.9,
        )
    )


def test_prompt_numbers_sources_and_keeps_recent_history() -> None:
    history = [("user", f"m{i}") for i in range(10)]
    p = build_prompt("When do you open?", [_chunk("We open at 9."), _chunk("Closed Fri.")], history)
    assert "[1] We open at 9." in p and "[2] Closed Fri." in p
    assert "m3" not in p and "m9" in p
    assert p.endswith("Customer: When do you open?")


def test_hallucinated_and_duplicate_citations_are_dropped() -> None:
    sources = [_chunk("a"), _chunk("b")]
    ans = GroundedAnswer(answer="x", cited_sources=[2, 2, 7, 0], answerable=True, language="en")
    cites = resolve_citations(ans, sources)
    assert [c["chunk_id"] for c in cites] == [sources[1].ref["chunk_id"]]


def test_fallback_is_localized() -> None:
    assert fallback_text("ar") != fallback_text("en")
    assert fallback_text("xx") == fallback_text("en")
