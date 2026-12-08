"""Database sessions.

Two kinds of session exist on purpose:

* `tenant_session(tenant_id)` - used by every feature. It switches to the unprivileged
  `app_tenant` role and sets `app.tenant_id` for the transaction, so Postgres RLS enforces
  isolation even if a query forgets a `WHERE tenant_id = ...`.
* `system_session()` - only for cross-tenant bootstrapping (signup, login lookup).
"""

import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import get_settings

_engine: AsyncEngine | None = None
_factory: async_sessionmaker[AsyncSession] | None = None


def get_engine() -> AsyncEngine:
    global _engine, _factory
    if _engine is None:
        _engine = create_async_engine(get_settings().database_url, pool_pre_ping=True)
        _factory = async_sessionmaker(_engine, expire_on_commit=False)
    return _engine


def _session_factory() -> async_sessionmaker[AsyncSession]:
    get_engine()
    assert _factory is not None
    return _factory


async def dispose_engine() -> None:
    global _engine, _factory
    if _engine is not None:
        await _engine.dispose()
    _engine, _factory = None, None


@asynccontextmanager
async def system_session() -> AsyncIterator[AsyncSession]:
    async with _session_factory()() as s, s.begin():
        yield s


@asynccontextmanager
async def tenant_session(tenant_id: uuid.UUID) -> AsyncIterator[AsyncSession]:
    async with _session_factory()() as s, s.begin():
        # SET LOCAL / is_local=true: both reset automatically at transaction end,
        # so a pooled connection can never leak one tenant's context to the next request.
        await s.execute(text("SET LOCAL ROLE app_tenant"))
        await s.execute(
            text("SELECT set_config('app.tenant_id', :tid, true)"), {"tid": str(tenant_id)}
        )
        yield s
