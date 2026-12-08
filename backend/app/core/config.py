from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_DEFAULT_SECRET = "dev-only-secret-change-me-in-production"  # noqa: S105


class Settings(BaseSettings):
    """All runtime configuration, read from env vars (see .env.example)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    env: Literal["dev", "test", "prod"] = "dev"
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/agent"
    jwt_secret: SecretStr = SecretStr(_DEFAULT_SECRET)
    jwt_ttl_minutes: int = 60 * 12
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:3000"])

    # LLM: "fake" gives deterministic offline behaviour for tests and local demos.
    llm_provider: Literal["gemini", "fake"] = "fake"
    gemini_api_key: SecretStr | None = None
    gemini_chat_model: str = "gemini-3.8-flash"
    gemini_embedding_model: str = "gemini-embedding-001"
    embedding_dim: int = 768

    # Retrieval
    chunk_size_chars: int = 1200
    chunk_overlap_chars: int = 200
    retrieval_top_k: int = 6
    retrieval_min_score: float = 0.35
    max_upload_bytes: int = 10 * 1024 * 1024

    @model_validator(mode="after")
    def _safe_in_prod(self) -> "Settings":
        if self.env == "prod":
            if (
                self.jwt_secret.get_secret_value() == _DEFAULT_SECRET
                or len(self.jwt_secret.get_secret_value()) < 32
            ):
                raise ValueError("Set a random JWT_SECRET of 32+ characters in production")
            if self.llm_provider == "fake":
                raise ValueError("LLM_PROVIDER=fake is not allowed in production")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
