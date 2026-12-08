"""Provider-agnostic LLM interfaces (ports). Features depend on these, never on a vendor SDK,
so providers can be swapped or faked in tests. See docs/adr/0003-llm-provider-port.md."""

from typing import Protocol

from pydantic import BaseModel, Field


class EmbeddingProvider(Protocol):
    dim: int

    async def embed_documents(self, texts: list[str]) -> list[list[float]]: ...

    async def embed_query(self, text: str) -> list[float]: ...


class GroundedAnswer(BaseModel):
    """Structured output contract for a grounded RAG answer."""

    answer: str = Field(description="Reply to the customer, in the customer's language.")
    cited_sources: list[int] = Field(
        default_factory=list, description="1-based indices of the sources actually used."
    )
    answerable: bool = Field(description="False when the sources do not contain the answer.")
    needs_human: bool = Field(
        default=False, description="True if the customer asks for a person or is upset."
    )
    language: str = Field(description="ISO 639-1 code of the customer's message, e.g. en, ar, fa.")


class ChatModel(Protocol):
    async def grounded_answer(self, system: str, prompt: str) -> GroundedAnswer: ...
