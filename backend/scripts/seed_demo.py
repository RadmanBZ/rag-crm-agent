"""Seed a demo workspace through the public API (works against local or deployed instances).

    uv run python scripts/seed_demo.py --api http://localhost:8000 \
        --email demo@example.com --password 'demo-password-123'
"""

import argparse
import time
from pathlib import Path

import httpx

KB = Path(__file__).resolve().parents[1] / "evals" / "kb"
ORDERS = [
    {"ref": "NH-1042", "status": "out for delivery", "eta": "today before 21:00", "total": "84.5"},
    {"ref": "NH-1043", "status": "processing", "eta": "in 2 working days", "total": "312"},
    {"ref": "NH-1037", "status": "delivered", "eta": "delivered", "total": "45"},
]
CONVERSATIONS = [
    ["Where is my order NH-1042?"],
    ["I want to buy a 3-seat sofa, what's the price with delivery? email me sara@example.com"],
    ["هل التوصيل مجاني داخل مسقط؟"],
    ["My dining table arrived damaged!", "Please call me +968 9123 4567"],
    ["قیمت تخت خواب دو نفره چنده؟ شماره من +968 9876 5432"],
    ["Can I talk to a manager about a bulk order for my hotel?"],
]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default="http://localhost:8000")
    ap.add_argument("--business", default="Noor Home Store")
    ap.add_argument("--email", default="demo@example.com")
    ap.add_argument("--password", default="demo-password-123")
    a = ap.parse_args()

    c = httpx.Client(base_url=f"{a.api.rstrip('/')}/api/v1", timeout=60)
    r = c.post("/auth/signup", json={"business_name": a.business, "email": a.email,
                                     "password": a.password})
    if r.status_code == 409:
        r = c.post("/auth/login", json={"email": a.email, "password": a.password})
    r.raise_for_status()
    c.headers["Authorization"] = f"Bearer {r.json()['access_token']}"

    for path in sorted(KB.glob("*.md")):
        c.post("/knowledge/documents",
               files={"file": (path.name, path.read_bytes(), "text/markdown")}).raise_for_status()
    c.put("/crm/orders", json=ORDERS).raise_for_status()
    time.sleep(2)  # let background ingestion finish

    for turns in CONVERSATIONS:
        cid = c.post("/conversations", json={"channel": "web"}).json()["id"]
        for text in turns:
            c.post(f"/conversations/{cid}/messages", json={"content": text}).raise_for_status()

    for contact in c.get("/crm/contacts").json():
        c.post(f"/crm/contacts/{contact['id']}/score").raise_for_status()

    me = c.get("/auth/me").json()
    print(f"Seeded workspace '{me['tenant_name']}'. Widget key: {me['widget_key']}")


if __name__ == "__main__":
    main()
