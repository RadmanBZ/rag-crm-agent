"""The most important guarantee of the platform: tenants never see each other's data,
enforced by the database (RLS), not only by application code."""

import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import select, text

from app.db.models import Document
from app.db.session import tenant_session
from tests.integration.helpers import signup, upload


async def test_api_never_returns_other_tenants_documents(client: AsyncClient) -> None:
    a, b = await signup(client, "Tenant A"), await signup(client, "Tenant B")
    await upload(client, a, "a.txt", "Secret pricing for tenant A only.")

    docs_b = (await client.get("/api/v1/knowledge/documents", headers=b)).json()
    assert docs_b == []
    hits_b = (
        await client.get("/api/v1/knowledge/search", params={"q": "secret pricing"}, headers=b)
    ).json()
    assert hits_b == []


async def test_rls_blocks_unfiltered_query_at_db_level(client: AsyncClient) -> None:
    a = await signup(client, "Tenant A")
    await upload(client, a, "a.txt", "Tenant A document")
    other = uuid.uuid4()
    async with tenant_session(other) as s:
        # Deliberately no WHERE tenant_id: RLS must still hide everything.
        assert (await s.scalars(select(Document))).all() == []


async def test_rls_rejects_cross_tenant_insert(client: AsyncClient) -> None:
    a = await signup(client, "Tenant A")
    me = (await client.get("/api/v1/auth/me", headers=a)).json()
    with pytest.raises(Exception, match="row-level security"):
        async with tenant_session(uuid.uuid4()) as s:
            s.add(
                Document(
                    tenant_id=uuid.UUID(me["tenant_id"]),
                    title="x",
                    mime_type="text/plain",
                    status="ready",
                    chunk_count=0,
                )
            )


async def test_no_tenant_context_means_no_rows() -> None:
    from app.db.session import system_session

    async with system_session() as s:
        await s.execute(text("SET LOCAL ROLE app_tenant"))
        assert (await s.scalars(select(Document))).all() == []
