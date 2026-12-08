import uuid

from httpx import AsyncClient


async def signup(client: AsyncClient, name: str = "Acme") -> dict[str, str]:
    r = await client.post(
        "/api/v1/auth/signup",
        json={
            "business_name": name,
            "email": f"{uuid.uuid4().hex[:10]}@example.com",
            "password": "a-very-strong-password",
        },
    )
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


async def upload(client: AsyncClient, headers: dict[str, str], name: str, text: str) -> str:
    r = await client.post(
        "/api/v1/knowledge/documents",
        headers=headers,
        files={"file": (name, text.encode(), "text/plain")},
    )
    assert r.status_code == 202, r.text
    return str(r.json()["id"])
