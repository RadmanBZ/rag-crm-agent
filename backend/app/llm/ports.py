"""Provider-agnostic LLM interfaces (ports). Features depend on these, never on a vendor SDK,
so providers can be swapped or faked in tests. See docs/adr/0003-llm-provider-port.md."""

from typing import Any, Literal, Protocol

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


class ToolSpec(BaseModel):
    """A function the model may call. `parameters` is a JSON schema object."""

    name: str
    description: str
    parameters: dict[str, Any]


class ToolCall(BaseModel):
    name: str
    args: dict[str, Any] = Field(default_factory=dict)


class LeadScore(BaseModel):
    score: int = Field(ge=0, le=100, description="Purchase intent, 0 = none, 100 = ready to buy.")
    stage: Literal["new", "qualified", "proposal", "won", "lost"] = Field(
        description="Best-fitting pipeline stage given the conversation."
    )
    summary: str = Field(description="One-sentence summary of what the contact wants.")
    next_action: str = Field(description="Concrete next step for the sales team.")


class ChatModel(Protocol):
    async def plan_tools(self, system: str, prompt: str, tools: list[ToolSpec]) -> list[ToolCall]:
        """Decide which tools (if any) to call before answering. May return several."""
        ...

    async def grounded_answer(self, system: str, prompt: str) -> GroundedAnswer: ...

    async def score_lead(self, transcript: str) -> LeadScore: ...
