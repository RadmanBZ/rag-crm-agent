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
