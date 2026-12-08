from httpx import AsyncClient

from tests.integration.helpers import signup, upload


async def test_public_widget_flow_and_visitor_isolation(client: AsyncClient) -> None:
    h = await signup(client, "Noor Home")
    await upload(client, h, "faq.txt", "Delivery inside Muscat is free above 20 OMR.")
    key = (await client.get("/api/v1/auth/me", headers=h)).json()["widget_key"]

    s1 = (await client.post(f"/api/v1/public/{key}/conversations")).json()
    s2 = (await client.post(f"/api/v1/public/{key}/conversations")).json()
    assert s1["business_name"] == "Noor Home"

    r = await client.post(
        f"/api/v1/public/conversations/{s1['conversation_id']}/messages",
        headers={"X-Visitor-Token": s1["visitor_token"]},
        json={"content": "is delivery free in muscat"},
    )
    assert r.status_code == 200 and r.json()["meta"]["grounded"] is True

    # Visitor 2's token cannot read visitor 1's conversation.
    r = await client.get(
        f"/api/v1/public/conversations/{s1['conversation_id']}/messages",
        headers={"X-Visitor-Token": s2["visitor_token"]},
    )
    assert r.status_code == 401
    # A dashboard JWT is not a visitor token.
    r = await client.get(
        f"/api/v1/public/conversations/{s1['conversation_id']}/messages",
        headers={"X-Visitor-Token": h["Authorization"].split()[1]},
    )
    assert r.status_code == 401


async def test_unknown_widget_key_and_rate_limit(client: AsyncClient) -> None:
    assert (await client.post("/api/v1/public/pk_nope/conversations")).status_code == 404
    h = await signup(client)
    key = (await client.get("/api/v1/auth/me", headers=h)).json()["widget_key"]
    codes = [
        (await client.post(f"/api/v1/public/{key}/conversations")).status_code for _ in range(7)
    ]
    assert codes.count(201) == 5 and codes[-1] == 429
