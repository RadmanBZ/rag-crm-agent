import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from app.core.config import get_settings
from app.core.errors import Unauthorized

_hasher = PasswordHasher()
_ALGO = "HS256"


def hash_password(raw: str) -> str:
    return _hasher.hash(raw)


def verify_password(raw: str, hashed: str) -> bool:
    try:
        return _hasher.verify(hashed, raw)
    except VerifyMismatchError:
        return False


@dataclass(frozen=True, slots=True)
class Principal:
    """Who is calling, resolved from the bearer token. Every request is tenant-scoped."""

    user_id: uuid.UUID
    tenant_id: uuid.UUID
    role: str


def issue_token(p: Principal) -> str:
    s = get_settings()
    now = datetime.now(UTC)
    claims = {
        "sub": str(p.user_id),
        "tid": str(p.tenant_id),
        "role": p.role,
        "iat": now,
        "exp": now + timedelta(minutes=s.jwt_ttl_minutes),
    }
    return jwt.encode(claims, s.jwt_secret.get_secret_value(), algorithm=_ALGO)


def decode_token(token: str) -> Principal:
    try:
        c = jwt.decode(token, get_settings().jwt_secret.get_secret_value(), algorithms=[_ALGO])
        return Principal(uuid.UUID(c["sub"]), uuid.UUID(c["tid"]), str(c["role"]))
    except (jwt.PyJWTError, KeyError, ValueError) as e:
        raise Unauthorized("Invalid or expired token") from e
