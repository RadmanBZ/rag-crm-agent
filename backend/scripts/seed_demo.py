"""Seed a demo workspace through the public API (works against local or deployed instances).

    uv run python scripts/seed_demo.py --api http://localhost:8000 \
        --email demo@example.com --password 'demo-password-123'

Every conversation goes through the real chat pipeline (planner, tools, retrieval, citations,
hand-off), so the dashboard shows what the product actually produced.

`--spread-days 45` (local only, needs DATABASE_URL) then moves each conversation and everything it
created back in time across the last 45 days, so the analytics charts have history to show.
"""

import argparse
import asyncio
import os
import random
import sys
import time
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx

BACKEND = Path(__file__).resolve().parents[1]
KB_DIRS = [BACKEND / "evals" / "kb", BACKEND / "scripts" / "demo_kb"]

ORDERS = [
    {"ref": "NH-1042", "status": "out for delivery", "eta": "today before 21:00", "total": "84.5"},
    {"ref": "NH-1043", "status": "processing", "eta": "in 2 working days", "total": "312"},
    {"ref": "NH-1037", "status": "delivered", "eta": "delivered", "total": "45"},
    {"ref": "NH-1051", "status": "packed", "eta": "tomorrow", "total": "640"},
    {"ref": "NH-1055", "status": "out for delivery", "eta": "today before 18:00", "total": "199"},
    {"ref": "NH-1058", "status": "awaiting payment", "eta": "after payment", "total": "95"},
    {"ref": "NH-1060", "status": "processing", "eta": "in 3 working days", "total": "1250"},
    {"ref": "NH-1064", "status": "delivered", "eta": "delivered", "total": "38"},
]

# A few fixed scenes that the screenshots and the README refer to.
SCENES = [
    ["Where is my order NH-1042?"],
    ["I want to buy a 3-seat sofa, what's the price with delivery? email me sara@example.com"],
    ["هل التوصيل مجاني داخل مسقط؟"],
    ["My dining table arrived damaged!", "Please call me +968 9123 4567"],
    ["قیمت تخت خواب دو نفره چنده؟ شماره من +968 9876 5432"],
    ["Can I talk to a manager about a bulk order for my hotel?"],
]

QUESTIONS = [
    "What is your return policy?",
    "Do you deliver to Sohar and how long does it take?",
    "Is delivery free inside Muscat?",
    "Can I pay cash on delivery?",
    "What warranty do sofas have?",
    "What time does the Al Khuwair showroom open on Friday?",
    "How much is assembly?",
    "How much is the Oslo 3-seat sofa?",
    "Do you ship to Dubai?",
    "Can I return a mattress?",
    "Price of the walnut dining table for 6?",
    "Do you accept Apple Pay?",
    "ما هي سياسة الإرجاع؟",
    "هل تقبلون الدفع عند الاستلام؟",
    "كم مدة الضمان على الأثاث؟",
    "ارسال به صحار چند روز طول میکشه؟",
    "گارانتی مبل چند ساله است؟",
    "نصب رایگان است؟",
]

ORDER_QUESTIONS = [
    "Where is my order {ref}?",
    "Any update on {ref}?",
    "وين طلبي {ref}؟",
    "سفارش {ref} کی میرسه؟",
]

LEADS = [
    ("Sara Al Balushi", "sara@example.com", "Oslo sofa and armchair, delivered to Qurum", 405),
    (
        "Khalid Al Harthy",
        "khalid.h@example.com",
        "Corner sofa Muscat L-shape, what is the price?",
        540,
    ),
    (
        "Maryam Al Lawati",
        "+968 9221 4410",
        "King bed frame and mattress, can you deliver this week?",
        564,
    ),
    (
        "Ahmed Al Rawahi",
        "ahmed.rawahi@example.com",
        "Quote for 40 bed frames for our hotel in Duqm",
        12400,
    ),
    ("Fatma Al Kindi", "+968 9550 1287", "Walnut dining table for 6, price with assembly?", 640),
    ("Yousef Al Amri", "yousef@example.com", "Office order: 25 bar stool sets, need a quote", 1750),
    ("Layla Hosseini", "layla.h@example.com", "قیمت کمد دو متری و تخت دو نفره چنده؟", 730),
    (
        "Hamad Al Siyabi",
        "+968 9100 7788",
        "I want to buy the oak coffee table and two side tables",
        171,
    ),
    ("Noura Al Maskari", "noura.m@example.com", "كم سعر الكنبة الزاوية مع التوصيل؟", 540),
    (
        "Omar Al Farsi",
        "omar.f@example.com",
        "Bulk order for a villa project, 18 rooms of furniture, need quote",
        9800,
    ),
    ("Reza Karimi", "+968 9333 2020", "خرید مبل سه نفره و میز ناهارخوری، قیمت؟", 925),
    (
        "Aisha Al Habsi",
        "aisha.h@example.com",
        "Wardrobe with sliding doors, price and delivery to Seeb?",
        420,
    ),
    ("Salim Al Mahrouqi", "+968 9666 4545", "Two orthopaedic mattresses, order today please", 398),
    ("Mona Al Zadjali", "mona.z@example.com", "Quote for furnishing a clinic waiting room", 2300),
]
STAGE_PLAN = ["won", "won", "proposal", "proposal", "qualified", "won", "lost", "proposal",
              "qualified", "won", "new", "qualified", "won", "new"]  # fmt: skip

COMPLAINTS = [
    "The wardrobe door arrived broken, I need a replacement",
    "My order came with a damaged table leg",
    "I want to complain, the delivery team was 3 hours late",
    "الكرسي وصل مكسور damaged",
]
HUMAN = [
    "Can I speak to a person please?",
    "I need a human agent about my invoice",
    "Talk to a manager about a corporate account",
]
AGENT_REPLIES = [
    "Hi, this is Huda from Noor Home. I'm sorry about that, a replacement is booked for tomorrow.",
    "Thanks for waiting. I've asked our sales manager to call you within the hour.",
    "Done. You'll get the corrected invoice by email shortly.",
]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default="http://localhost:8000")
    ap.add_argument("--business", default="Noor Home Store")
    ap.add_argument("--email", default="demo@example.com")
    ap.add_argument("--password", default="demo-password-123")
    ap.add_argument("--chats", type=int, default=90, help="extra simulated conversations")
    ap.add_argument("--spread-days", type=int, default=0, help="backdate history (local DB only)")
    a = ap.parse_args()
    rnd = random.Random(7)  # noqa: S311 - reproducible demo data, not security

    c = httpx.Client(base_url=f"{a.api.rstrip('/')}/api/v1", timeout=60)
    r = c.post(
        "/auth/signup", json={"business_name": a.business, "email": a.email, "password": a.password}
    )
    if r.status_code == 409:
        r = c.post("/auth/login", json={"email": a.email, "password": a.password})
    r.raise_for_status()
    c.headers["Authorization"] = f"Bearer {r.json()['access_token']}"
    tenant_id = c.get("/auth/me").json()["tenant_id"]

    for d in KB_DIRS:
        for path in sorted(d.glob("*.md")):
            c.post(
                "/knowledge/documents",
                files={"file": (path.name, path.read_bytes(), "text/markdown")},
            ).raise_for_status()
    c.put("/crm/orders", json=ORDERS).raise_for_status()
    time.sleep(2)  # let background ingestion finish

    def chat(turns: list[str]) -> str:
        cid: str = c.post("/conversations", json={"channel": "web"}).json()["id"]
        for text in turns:
            c.post(f"/conversations/{cid}/messages", json={"content": text}).raise_for_status()
        return cid

    for turns in SCENES:
        chat(turns)

    # Leads: named contacts with deals moved through the pipeline by a "salesperson".
    for _name, handle, interest, _value in LEADS:
        chat([f"{interest}. Contact me: {handle}"])
    contacts = {x.get("email") or x.get("phone"): x for x in c.get("/crm/contacts").json()}
    for (name, handle, _, value), stage in zip(LEADS, STAGE_PLAN, strict=True):
        key = handle.replace(" ", "")
        contact = contacts.get(handle) or contacts.get(key)
        if not contact:
            continue
        c.patch(f"/crm/contacts/{contact['id']}", json={"name": name}).raise_for_status()
        for deal in c.get(f"/crm/contacts/{contact['id']}").json()["deals"]:
            c.patch(
                f"/crm/deals/{deal['id']}", json={"stage": stage, "value": str(value)}
            ).raise_for_status()

    # Background traffic: questions, order lookups, complaints and hand-offs.
    refs = [o["ref"] for o in ORDERS]
    for _ in range(a.chats):
        roll = rnd.random()
        if roll < 0.55:
            turns = rnd.sample(QUESTIONS, k=rnd.choice([1, 1, 2]))
        elif roll < 0.8:
            turns = [rnd.choice(ORDER_QUESTIONS).format(ref=rnd.choice(refs))]
        elif roll < 0.9:
            turns = [rnd.choice(COMPLAINTS)]
        else:
            turns = [rnd.choice(QUESTIONS), rnd.choice(HUMAN)]
        chat(turns)

    # The team works the queue: replies to some hand-offs, closes others.
    queue = c.get("/inbox", params={"status": "human", "limit": 200}).json()
    for i, item in enumerate(queue[4:]):
        cid = item["conversation_id"]
        c.post(f"/inbox/{cid}/reply", json={"content": AGENT_REPLIES[i % 3]}).raise_for_status()
        done = "bot" if i % 5 == 4 else "closed"
        c.post(f"/inbox/{cid}/status", json={"status": done}).raise_for_status()
    for i, t in enumerate(c.get("/crm/tickets", params={"status": "open"}).json()):
        if i % 3 != 0:
            c.patch(f"/crm/tickets/{t['id']}", json={"status": "resolved"}).raise_for_status()

    for contact in c.get("/crm/contacts").json():
        c.post(f"/crm/contacts/{contact['id']}/score").raise_for_status()

    if a.spread_days:
        asyncio.run(spread_history(tenant_id, a.spread_days, rnd))

    me = c.get("/auth/me").json()
    print(f"Seeded workspace '{me['tenant_name']}'. Widget key: {me['widget_key']}")


async def spread_history(tenant_id: str, days: int, rnd: random.Random) -> None:
    """Move each conversation (and its messages, contact, deals, tickets) to a random past
    moment, busier on recent days and during Gulf business hours."""
    sys.path.insert(0, str(BACKEND))
    from sqlalchemy import text
    from sqlalchemy.ext.asyncio import create_async_engine

    from app.core.config import get_settings

    engine = create_async_engine(os.environ.get("DATABASE_URL") or get_settings().database_url)
    now = datetime.now(UTC).replace(tzinfo=None)
    async with engine.begin() as db:
        rows = (
            await db.execute(
                text(
                    "SELECT id, contact_id FROM conversations WHERE tenant_id = :t "
                    "ORDER BY created_at"
                ),
                {"t": tenant_id},
            )
        ).all()
        recent = rows[-6:]  # the fixed scenes stay "today" for the inbox
        for cid, contact_id in rows:
            if (cid, contact_id) in recent and rnd.random() < 0.7:
                continue
            day = min(days - 1, int(rnd.triangular(0, days, 0)))
            hour_local = rnd.choices(range(24), weights=_HOUR_WEIGHTS)[0]
            when = (now - timedelta(days=day)).replace(
                hour=(hour_local - 4) % 24, minute=rnd.randrange(60), second=rnd.randrange(60)
            )
            if when > now:
                when -= timedelta(days=1)
            shift = {"t": tenant_id, "c": cid, "w": when}
            await db.execute(
                text(
                    "WITH o AS (SELECT min(created_at) AS m FROM messages "
                    "WHERE conversation_id = :c) UPDATE messages "
                    "SET created_at = CAST(:w AS timestamp) + (created_at - (SELECT m FROM o)) "
                    "WHERE conversation_id = :c"
                ),
                shift,
            )
            await db.execute(
                text("UPDATE conversations SET created_at = :w, updated_at = :w WHERE id = :c"),
                shift,
            )
            await db.execute(
                text("UPDATE tickets SET created_at = :w WHERE conversation_id = :c"), shift
            )
            if contact_id:
                shift["k"] = contact_id
                await db.execute(text("UPDATE contacts SET created_at = :w WHERE id = :k"), shift)
                await db.execute(
                    text("UPDATE deals SET created_at = :w WHERE contact_id = :k"), shift
                )
        await db.execute(
            text(
                "UPDATE conversations c SET updated_at = m.last FROM "
                "(SELECT conversation_id, max(created_at) AS last FROM messages "
                " GROUP BY 1) m WHERE m.conversation_id = c.id AND c.tenant_id = :t"
            ),
            {"t": tenant_id},
        )
    await engine.dispose()


# Muscat local hours (UTC+4): quiet at night, peaks late morning and evening.
_HOUR_WEIGHTS = [1, 1, 0.5, 0.3, 0.3, 0.5, 1, 2, 4, 6, 8, 9, 8, 7, 6, 6, 7, 8, 10, 11, 10, 8, 5, 2]

if __name__ == "__main__":
    main()
