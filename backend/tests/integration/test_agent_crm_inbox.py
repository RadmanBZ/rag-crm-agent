from httpx import AsyncClient

from tests.integration.helpers import signup, upload


async def _conv(client: AsyncClient, h: dict[str, str]) -> str:
    return str((await client.post("/api/v1/conversations", headers=h, json={})).json()["id"])


async def _say(client: AsyncClient, h: dict[str, str], cid: str, text: str) -> dict:  # type: ignore[type-arg]
    r = await client.post(
        f"/api/v1/conversations/{cid}/messages", headers=h, json={"content": text}
    )
    assert r.status_code == 200, r.text
    return r.json()  # type: ignore[no-any-return]


async def test_order_status_tool_answers_from_synced_orders(client: AsyncClient) -> None:
    h = await signup(client)
    r = await client.put(
        "/api/v1/crm/orders",
        headers=h,
        json=[
            {"ref": "NH-1042", "status": "shipped", "eta": "2026-12-10", "total": "84.500"},
        ],
    )
    assert r.json() == {"upserted": 1}
    # Idempotent re-sync updates instead of duplicating.
    await client.put(
        "/api/v1/crm/orders", headers=h, json=[{"ref": "nh-1042", "status": "out for delivery"}]
    )

    msg = await _say(client, h, await _conv(client, h), "Where is my order NH-1042?")
    assert msg["meta"]["grounded"] is True
    assert msg["meta"]["tools"] == [{"name": "get_order_status", "ok": True}]
    assert msg["citations"][0]["type"] == "tool"
    assert "out for delivery" in msg["content"]


async def test_order_tool_cannot_read_other_tenants_orders(client: AsyncClient) -> None:
    a, b = await signup(client, "Shop A"), await signup(client, "Shop B")
    await client.put("/api/v1/crm/orders", headers=a, json=[{"ref": "AA-9001", "status": "paid"}])
    msg = await _say(client, b, await _conv(client, b), "status of AA-9001 please")
    assert "paid" not in msg["content"]


async def test_lead_capture_scoring_and_pipeline(client: AsyncClient) -> None:
    h = await signup(client)
    await upload(client, h, "prices.txt", "Sofa prices start at 250 OMR. We deliver in Muscat.")
    cid = await _conv(client, h)
    await _say(client, h, cid, "I want to buy a sofa, what is the price? email me sara@x.com")

    contacts = (await client.get("/api/v1/crm/contacts", headers=h)).json()
    assert len(contacts) == 1 and contacts[0]["email"] == "sara@x.com"
    contact_id = contacts[0]["id"]

    # Same email again -> same contact, not a duplicate.
    await _say(client, h, await _conv(client, h), "it's sara@x.com again, price for delivery?")
    assert len((await client.get("/api/v1/crm/contacts", headers=h)).json()) == 1

    scored = (await client.post(f"/api/v1/crm/contacts/{contact_id}/score", headers=h)).json()
    assert scored["lead_score"] >= 60 and scored["next_action"]

    detail = (await client.get(f"/api/v1/crm/contacts/{contact_id}", headers=h)).json()
    assert cid in detail["conversation_ids"]
    stages = {d["stage"] for d in detail["deals"]}
    assert "qualified" in stages  # AI moved the open deal forward

    deal_id = detail["deals"][0]["id"]
    r = await client.patch(
        f"/api/v1/crm/deals/{deal_id}", headers=h, json={"stage": "won", "value": "250"}
    )
    assert r.json()["stage"] == "won"
    pipe = {p["stage"]: p for p in (await client.get("/api/v1/crm/pipeline", headers=h)).json()}
    assert pipe["won"]["count"] == 1 and float(pipe["won"]["value"]) == 250


async def test_complaint_opens_ticket(client: AsyncClient) -> None:
    h = await signup(client)
    await _say(client, h, await _conv(client, h), "My table arrived damaged!")
    tickets = (await client.get("/api/v1/crm/tickets", headers=h)).json()
    assert len(tickets) == 1 and tickets[0]["priority"] == "high"


async def test_inbox_handoff_agent_reply_and_return_to_bot(client: AsyncClient) -> None:
    h = await signup(client)
    await upload(client, h, "faq.txt", "We open at 10:00 every day.")
    cid = await _conv(client, h)
    await _say(client, h, cid, "can I speak to a manager about a custom order")

    queue = (await client.get("/api/v1/inbox", headers=h, params={"status": "human"})).json()
    assert [q["conversation_id"] for q in queue] == [cid]
    assert queue[0]["last_message"]

    r = await client.post(
        f"/api/v1/inbox/{cid}/reply", headers=h, json={"content": "Hi, this is Ali from sales."}
    )
    assert r.json()["role"] == "agent"
    assert (await _say(client, h, cid, "thanks Ali"))["meta"] == {"handed_off": True}

    await client.post(f"/api/v1/inbox/{cid}/status", headers=h, json={"status": "bot"})
    back = await _say(client, h, cid, "when do you open")
    assert back["meta"]["grounded"] is True
