from httpx import AsyncClient

from tests.integration.helpers import signup, upload


async def _chat(client: AsyncClient, h: dict[str, str], *texts: str) -> None:
    cid = (await client.post("/api/v1/conversations", headers=h, json={})).json()["id"]
    for t in texts:
        r = await client.post(
            f"/api/v1/conversations/{cid}/messages", headers=h, json={"content": t}
        )
        assert r.status_code == 200, r.text


async def test_overview_counts_quality_languages_and_tools(client: AsyncClient) -> None:
    h = await signup(client)
    await upload(client, h, "policy.txt", "Returns are accepted within 14 days of delivery.")
    await _chat(client, h, "Can I make returns within 14 days?")
    await _chat(client, h, "هل يمكنني الإرجاع؟")
    await _chat(client, h, "I want to buy a sofa, email me lead@example.com")

    r = await client.get(
        "/api/v1/analytics/overview", headers=h, params={"days": 7, "tz": "Asia/Muscat"}
    )
    assert r.status_code == 200, r.text
    a = r.json()
    t = a["totals"]
    assert t["conversations"] == 3
    assert t["customer_messages"] == 3
    assert t["bot_answers"] == 3
    assert 0 <= t["grounded_rate"] <= 1
    assert round(t["grounded_rate"] + t["handoff_rate"], 4) >= 0.99
    assert t["documents"] == 1 and t["contacts"] == 1
    assert len(a["daily"]) == 7
    assert sum(d["conversations"] for d in a["daily"]) == 3
    assert {x["key"] for x in a["languages"]} >= {"en", "ar"}
    assert {x["name"] for x in a["tools"]} == {"capture_lead"}
    assert sum(c["count"] for c in a["heatmap"]) == 3
    assert sum(b["count"] for b in a["lead_scores"]) == 0  # not scored yet


async def test_overview_is_tenant_isolated(client: AsyncClient) -> None:
    a, b = await signup(client, "Shop A"), await signup(client, "Shop B")
    await _chat(client, a, "hello there")
    r = await client.get("/api/v1/analytics/overview", headers=b)
    t = r.json()["totals"]
    assert t["conversations"] == 0 and t["customer_messages"] == 0
    assert t["grounded_rate"] is None


async def test_overview_rejects_bad_input(client: AsyncClient) -> None:
    h = await signup(client)
    bad_tz = await client.get("/api/v1/analytics/overview", headers=h, params={"tz": "Mars/Base"})
    assert bad_tz.status_code == 400
    bad_days = await client.get("/api/v1/analytics/overview", headers=h, params={"days": 2})
    assert bad_days.status_code == 422
    assert (await client.get("/api/v1/analytics/overview")).status_code == 401
