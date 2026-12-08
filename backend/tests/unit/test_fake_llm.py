import math

from app.llm.fake import FakeChatModel, FakeEmbeddings


def _cos(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b, strict=True))


async def test_fake_embeddings_are_normalized_and_semantic_enough() -> None:
    e = FakeEmbeddings(dim=256)
    doc, related, unrelated = await e.embed_documents(
        ["refund policy 30 days", "what is the refund policy", "pizza toppings list"]
    )
    assert math.isclose(sum(x * x for x in doc), 1.0, rel_tol=1e-6)
    assert _cos(doc, related) > _cos(doc, unrelated)


async def test_fake_chat_declines_without_sources() -> None:
    ans = await FakeChatModel().grounded_answer("sys", "<sources>\n\n</sources>\nCustomer: hi")
    assert ans.answerable is False
