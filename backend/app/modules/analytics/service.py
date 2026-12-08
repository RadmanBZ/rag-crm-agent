"""Read-only analytics over the tenant's own data.

Every query runs inside `tenant_session`, so Row-Level Security scopes it to one business
without a `WHERE tenant_id` in sight. Aggregation happens in Postgres; at most a few hundred
rows come back regardless of data volume.
"""

import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import tenant_session
from app.modules.analytics.schemas import (
    AnalyticsOut,
    Bucket,
    DayPoint,
    HeatCell,
    Previous,
    SourceUsage,
    ToolUsage,
    Totals,
)

LEAD_BUCKETS = ("0-19", "20-39", "40-59", "60-79", "80-100")

_ANSWER_STATS = """
SELECT count(*) FILTER (WHERE role = 'user') AS customer_messages,
       count(*) FILTER (WHERE role = 'assistant') AS answers,
       count(*) FILTER (WHERE role = 'assistant' AND (meta->>'grounded')::bool) AS grounded,
       count(*) FILTER (WHERE role = 'assistant' AND (meta->>'needs_human')::bool) AS handed_off,
       avg((meta->>'latency_ms')::int) FILTER (WHERE role = 'assistant') AS avg_latency,
       percentile_cont(0.95) WITHIN GROUP (ORDER BY (meta->>'latency_ms')::int)
           FILTER (WHERE role = 'assistant') AS p95_latency
FROM messages WHERE created_at >= :start AND created_at < :end
"""


def _rate(part: int, whole: int) -> float | None:
    return round(part / whole, 4) if whole else None


def _int(v: Any) -> int | None:
    return None if v is None else round(float(v))


async def _rows(s: AsyncSession, sql: str, **params: Any) -> list[Any]:
    return list((await s.execute(text(sql), params)).all())


async def _period(s: AsyncSession, start: datetime, end: datetime) -> tuple[int, Any]:
    convs = (
        await s.execute(
            text(
                "SELECT count(*) FROM conversations "
                "WHERE created_at >= :start AND created_at < :end"
            ),
            {"start": start, "end": end},
        )
    ).scalar_one()
    stats = (await s.execute(text(_ANSWER_STATS), {"start": start, "end": end})).one()
    return int(convs), stats


async def overview(
    tenant_id: uuid.UUID, days: int, tz: str = "UTC", now: datetime | None = None
) -> AnalyticsOut:
    """Timestamps are stored as naive UTC; `(created_at AT TIME ZONE 'UTC') AT TIME ZONE :tz`
    converts them to the viewer's wall clock for day and hour buckets."""
    zone = ZoneInfo(tz)
    now = now or datetime.now(UTC)
    first_day = now.astimezone(zone).date() - timedelta(days=days - 1)
    start = (
        datetime.combine(first_day, datetime.min.time(), tzinfo=zone)
        .astimezone(UTC)
        .replace(tzinfo=None)
    )
    prev_start = start - timedelta(days=days)
    end = now.astimezone(UTC).replace(tzinfo=None) + timedelta(seconds=1)
    p = {"start": start, "end": end, "tz": tz}

    async with tenant_session(tenant_id) as s:
        convs, st = await _period(s, start, end)
        prev_convs, pst = await _period(s, prev_start, start)

        daily_conv = {
            r.d: r.n
            for r in await _rows(
                s,
                "SELECT ((created_at AT TIME ZONE 'UTC') AT TIME ZONE :tz)::date AS d, "
                "count(*) AS n "
                "FROM conversations "
                "WHERE created_at >= :start AND created_at < :end GROUP BY 1",
                **p,
            )
        }
        daily_msg = {
            r.d: r
            for r in await _rows(
                s,
                "SELECT ((created_at AT TIME ZONE 'UTC') AT TIME ZONE :tz)::date AS d, "
                "count(*) FILTER (WHERE role = 'user') AS messages, "
                "count(*) FILTER (WHERE role = 'assistant' AND (meta->>'grounded')::bool) "
                "AS grounded, "
                "count(*) FILTER (WHERE role = 'assistant' AND (meta->>'needs_human')::bool) "
                "AS handed_off, "
                "avg((meta->>'latency_ms')::int) FILTER (WHERE role = 'assistant') AS lat "
                "FROM messages WHERE created_at >= :start AND created_at < :end GROUP BY 1",
                **p,
            )
        }
        daily: list[DayPoint] = []
        for i in range(days):
            d: date = first_day + timedelta(days=i)
            m = daily_msg.get(d)
            daily.append(
                DayPoint(
                    day=d,
                    conversations=daily_conv.get(d, 0),
                    messages=m.messages if m else 0,
                    grounded=m.grounded if m else 0,
                    handed_off=m.handed_off if m else 0,
                    avg_latency_ms=_int(m.lat) if m else None,
                )
            )

        languages = [
            Bucket(key=r.k, count=r.n)
            for r in await _rows(
                s,
                "SELECT coalesce(meta->>'language', 'unknown') AS k, count(*) AS n FROM messages "
                "WHERE role = 'assistant' AND created_at >= :start AND created_at < :end "
                "GROUP BY 1 ORDER BY 2 DESC",
                **p,
            )
        ]
        channels = [
            Bucket(key=r.k, count=r.n)
            for r in await _rows(
                s,
                "SELECT channel AS k, count(*) AS n FROM conversations "
                "WHERE created_at >= :start AND created_at < :end GROUP BY 1 ORDER BY 2 DESC",
                **p,
            )
        ]
        statuses = [
            Bucket(key=r.k, count=r.n)
            for r in await _rows(
                s, "SELECT status AS k, count(*) AS n FROM conversations GROUP BY 1 ORDER BY 2 DESC"
            )
        ]
        tools = [
            ToolUsage(name=r.name, calls=r.calls, ok=r.ok)
            for r in await _rows(
                s,
                "SELECT t->>'name' AS name, count(*) AS calls, "
                "count(*) FILTER (WHERE (t->>'ok')::bool) AS ok "
                "FROM messages, jsonb_array_elements(coalesce(meta->'tools', '[]'::jsonb)) t "
                "WHERE role = 'assistant' AND created_at >= :start AND created_at < :end "
                "GROUP BY 1 ORDER BY 2 DESC",
                **p,
            )
        ]
        heatmap = [
            HeatCell(dow=int(r.dow), hour=int(r.h), count=r.n)
            for r in await _rows(
                s,
                "SELECT extract(isodow FROM t) - 1 AS dow, extract(hour FROM t) AS h, "
                "count(*) AS n FROM (SELECT (created_at AT TIME ZONE 'UTC') AT TIME ZONE :tz AS t "
                "FROM messages WHERE role = 'user' AND created_at >= :start AND created_at < :end"
                ") m GROUP BY 1, 2",
                **p,
            )
        ]
        top_sources = [
            SourceUsage(title=r.title, type=r.type, count=r.n)
            for r in await _rows(
                s,
                "SELECT c->>'title' AS title, c->>'type' AS type, count(*) AS n "
                "FROM messages, jsonb_array_elements(citations) c "
                "WHERE role = 'assistant' AND created_at >= :start AND created_at < :end "
                "GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 8",
                **p,
            )
        ]
        scores = {
            int(r.b): r.n
            for r in await _rows(
                s,
                "SELECT least(lead_score / 20, 4) AS b, count(*) AS n FROM contacts "
                "WHERE lead_score IS NOT NULL GROUP BY 1",
            )
        }
        lead_scores = [Bucket(key=k, count=scores.get(i, 0)) for i, k in enumerate(LEAD_BUCKETS)]
        tickets = [
            Bucket(key=r.k, count=r.n)
            for r in await _rows(
                s,
                "SELECT priority AS k, count(*) AS n FROM tickets WHERE status = 'open' "
                "GROUP BY 1 ORDER BY 2 DESC",
            )
        ]
        c = (
            await s.execute(
                text(
                    "SELECT (SELECT count(*) FROM contacts) AS contacts, "
                    "(SELECT avg(lead_score) FROM contacts) AS avg_score, "
                    "(SELECT count(*) FROM tickets WHERE status = 'open') AS open_tickets, "
                    "(SELECT coalesce(sum(value), 0) FROM deals "
                    " WHERE stage NOT IN ('won', 'lost')) AS pipeline, "
                    "(SELECT coalesce(sum(value), 0) FROM deals WHERE stage = 'won') AS won, "
                    "(SELECT count(*) FROM documents) AS docs, "
                    "(SELECT count(*) FROM chunks) AS chunks"
                )
            )
        ).one()

    return AnalyticsOut(
        days=days,
        totals=Totals(
            conversations=convs,
            customer_messages=st.customer_messages,
            bot_answers=st.answers,
            grounded_rate=_rate(st.grounded, st.answers),
            handoff_rate=_rate(st.handed_off, st.answers),
            avg_latency_ms=_int(st.avg_latency),
            p95_latency_ms=_int(st.p95_latency),
            contacts=c.contacts,
            avg_lead_score=None if c.avg_score is None else round(float(c.avg_score), 1),
            open_tickets=c.open_tickets,
            pipeline_value=Decimal(c.pipeline),
            won_value=Decimal(c.won),
            documents=c.docs,
            chunks=c.chunks,
        ),
        previous=Previous(
            conversations=prev_convs,
            customer_messages=pst.customer_messages,
            grounded_rate=_rate(pst.grounded, pst.answers),
            handoff_rate=_rate(pst.handed_off, pst.answers),
            avg_latency_ms=_int(pst.avg_latency),
        ),
        daily=daily,
        languages=languages,
        channels=channels,
        statuses=statuses,
        tools=tools,
        heatmap=heatmap,
        top_sources=top_sources,
        lead_scores=lead_scores,
        tickets_by_priority=tickets,
    )
