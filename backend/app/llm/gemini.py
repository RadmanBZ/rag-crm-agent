"""Gemini adapter (google-genai SDK) implementing the LLM ports."""

from google import genai
from google.genai import types

from app.llm.ports import GroundedAnswer

_BATCH = 100  # embed_content accepts batches; keep requests bounded


class GeminiEmbeddings:
    def __init__(self, client: genai.Client, model: str, dim: int) -> None:
        self._client, self._model, self.dim = client, model, dim

    async def _embed(self, texts: list[str], task: str) -> list[list[float]]:
        out: list[list[float]] = []
        for i in range(0, len(texts), _BATCH):
            res = await self._client.aio.models.embed_content(
                model=self._model,
                contents=texts[i : i + _BATCH],
                config=types.EmbedContentConfig(task_type=task, output_dimensionality=self.dim),
            )
            out.extend(list(e.values or []) for e in res.embeddings or [])
        return out

    async def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return await self._embed(texts, "RETRIEVAL_DOCUMENT")

    async def embed_query(self, text: str) -> list[float]:
        return (await self._embed([text], "RETRIEVAL_QUERY"))[0]


class GeminiChatModel:
    def __init__(self, client: genai.Client, model: str) -> None:
        self._client, self._model = client, model

    async def grounded_answer(self, system: str, prompt: str) -> GroundedAnswer:
        res = await self._client.aio.models.generate_content(
            model=self._model,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system,
                response_mime_type="application/json",
                response_schema=GroundedAnswer,
                temperature=0.2,
            ),
        )
        if isinstance(res.parsed, GroundedAnswer):
            return res.parsed
        return GroundedAnswer.model_validate_json(res.text or "{}")
