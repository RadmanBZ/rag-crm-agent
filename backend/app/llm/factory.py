from functools import lru_cache

from app.core.config import get_settings
from app.llm.ports import ChatModel, EmbeddingProvider


@lru_cache
def get_embeddings() -> EmbeddingProvider:
    s = get_settings()
    if s.llm_provider == "gemini":
        from app.llm.gemini import GeminiEmbeddings

        return GeminiEmbeddings(_client(), s.gemini_embedding_model, s.embedding_dim)
    from app.llm.fake import FakeEmbeddings

    return FakeEmbeddings(s.embedding_dim)


@lru_cache
def get_chat_model() -> ChatModel:
    s = get_settings()
    if s.llm_provider == "gemini":
        from app.llm.gemini import GeminiChatModel

        return GeminiChatModel(_client(), s.gemini_chat_model)
    from app.llm.fake import FakeChatModel

    return FakeChatModel()


@lru_cache
def _client():  # type: ignore[no-untyped-def]
    from google import genai

    key = get_settings().gemini_api_key
    if key is None:
        raise RuntimeError("GEMINI_API_KEY is required when LLM_PROVIDER=gemini")
    return genai.Client(api_key=key.get_secret_value())
