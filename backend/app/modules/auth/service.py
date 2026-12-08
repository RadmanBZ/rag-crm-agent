import re
import secrets
import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.errors import Conflict, NotFound, Unauthorized
from app.core.security import Principal, hash_password, issue_token, verify_password
from app.db.models import Tenant, User
from app.db.session import system_session
from app.modules.auth.schemas import LoginIn, MeOut, SignupIn

# Pre-computed so unknown emails cost the same as wrong passwords (no user enumeration by timing).
_DUMMY_HASH = hash_password(secrets.token_urlsafe(16))


def _slugify(name: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:40] or "workspace"
    return f"{base}-{secrets.token_hex(3)}"


async def signup(data: SignupIn) -> str:
    """Creates a tenant and its owner atomically, returns an access token."""
    tenant = Tenant(
        id=uuid.uuid4(),
        name=data.business_name,
        slug=_slugify(data.business_name),
        widget_key=f"pk_{secrets.token_urlsafe(24)}",
    )
    user = User(
        id=uuid.uuid4(),
        tenant_id=tenant.id,
        email=data.email.lower(),
        password_hash=hash_password(data.password),
        role="owner",
    )
    try:
        async with system_session() as s:
            s.add(tenant)
            await s.flush()
            s.add(user)
    except IntegrityError as e:
        raise Conflict("An account with this email already exists") from e
    return issue_token(Principal(user.id, tenant.id, user.role))


async def login(data: LoginIn) -> str:
    async with system_session() as s:
        user = await s.scalar(select(User).where(User.email == data.email.lower()))
    if user is None:
        verify_password(data.password, _DUMMY_HASH)
        raise Unauthorized("Invalid email or password")
    if not verify_password(data.password, user.password_hash):
        raise Unauthorized("Invalid email or password")
    return issue_token(Principal(user.id, user.tenant_id, user.role))


async def me(p: Principal) -> MeOut:
    async with system_session() as s:
        tenant = await s.get(Tenant, p.tenant_id)
    if tenant is None:
        raise NotFound("Workspace not found")
    return MeOut(
        user_id=p.user_id,
        tenant_id=p.tenant_id,
        tenant_name=tenant.name,
        role=p.role,
        widget_key=tenant.widget_key,
    )
