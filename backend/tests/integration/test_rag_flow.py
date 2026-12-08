from httpx import AsyncClient

from tests.integration.helpers import signup, upload


async def test_upload_ingest_and_grounded_answer_with_citation(client: AsyncClient) -> None:
    h = await signup(client)
    doc_id = await upload(
        client,
        h,
        "faq.txt",
        "Refund policy: refunds are accepted within 30 days of delivery.\n\n"
        "Shipping: we ship to all GCC countries in 3 to 5 days.",
    )
    docs = (await client.get("/api/v1/knowledge/documents", headers=h)).json()
    assert docs[0]["status"] == "ready" and docs[0]["chunk_count"] >= 1

    conv = (await client.post("/api/v1/conversations", headers=h, json={})).json()
    r = await client.post(
        f"/api/v1/conversations/{conv['id']}/messages",
        headers=h,
        json={"content": "what is your refund policy"},
    )
    assert r.status_code == 200, r.text
    msg = r.json()
    assert msg["meta"]["grounded"] is True
    assert msg["citations"][0]["document_id"] == doc_id
    assert "30 days" in msg["content"]


async def test_unanswerable_question_hands_off_to_human(client: AsyncClient) -> None:
    h = await signup(client)
    conv = (await client.post("/api/v1/conversations", headers=h, json={})).json()
    r = (
        await client.post(
            f"/api/v1/conversations/{conv['id']}/messages",
            headers=h,
            json={"content": "do you sell spaceships"},
        )
    ).json()
    assert r["meta"]["grounded"] is False and r["meta"]["needs_human"] is True
    assert r["citations"] == []

    # After hand-off the bot stays silent.
    r2 = (
        await client.post(
            f"/api/v1/conversations/{conv['id']}/messages", headers=h, json={"content": "hello?"}
        )
    ).json()
    assert r2["meta"] == {"handed_off": True}
    history = (await client.get(f"/api/v1/conversations/{conv['id']}/messages", headers=h)).json()
    assert [m["role"] for m in history] == ["user", "assistant", "user"]


async def test_unsupported_file_is_rejected(client: AsyncClient) -> None:
    h = await signup(client)
    r = await client.post(
        "/api/v1/knowledge/documents",
        headers=h,
        files={"file": ("x.exe", b"MZ", "application/octet-stream")},
    )
    assert r.status_code == 415


async def test_auth_required_and_duplicate_signup(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/knowledge/documents")).status_code == 401
    body = {"business_name": "Dup", "email": "dup@example.com", "password": "a-strong-password"}
    await client.post("/api/v1/auth/signup", json=body)
    r = await client.post("/api/v1/auth/signup", json=body)
    assert r.status_code == 409
    ok = await client.post(
        "/api/v1/auth/login", json={"email": "dup@example.com", "password": "a-strong-password"}
    )
    assert ok.status_code == 200
    bad = await client.post(
        "/api/v1/auth/login", json={"email": "dup@example.com", "password": "nope"}
    )
    assert bad.status_code == 401
