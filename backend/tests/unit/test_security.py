import uuid

import pytest

from app.core.errors import Unauthorized
from app.core.security import (
    Principal,
    decode_token,
    hash_password,
    issue_token,
    verify_password,
)


def test_password_roundtrip() -> None:
    h = hash_password("correct horse battery")
    assert verify_password("correct horse battery", h)
    assert not verify_password("wrong", h)


def test_token_roundtrip_and_tamper_detection() -> None:
    p = Principal(uuid.uuid4(), uuid.uuid4(), "owner")
    token = issue_token(p)
    assert decode_token(token) == p
    with pytest.raises(Unauthorized):
        decode_token(token[:-2] + "xx")


def test_production_refuses_default_secret_and_fake_llm() -> None:
    from pydantic import ValidationError

    from app.core.config import Settings

    with pytest.raises(ValidationError):
        Settings(env="prod", jwt_secret="short", llm_provider="gemini")
    with pytest.raises(ValidationError):
        Settings(env="prod", jwt_secret="x" * 40, llm_provider="fake")
    assert Settings(env="prod", jwt_secret="x" * 40, llm_provider="gemini").env == "prod"
