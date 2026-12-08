from datetime import date
from decimal import Decimal

from pydantic import BaseModel


class Bucket(BaseModel):
    key: str
    count: int


class DayPoint(BaseModel):
    day: date
    conversations: int
    messages: int
    grounded: int
    handed_off: int
    avg_latency_ms: int | None


class ToolUsage(BaseModel):
    name: str
    calls: int
    ok: int


class HeatCell(BaseModel):
    dow: int  # 0 = Monday
    hour: int
    count: int


class SourceUsage(BaseModel):
    title: str
    type: str
    count: int


class Totals(BaseModel):
    conversations: int
    customer_messages: int
    bot_answers: int
    grounded_rate: float | None
    handoff_rate: float | None
    avg_latency_ms: int | None
    p95_latency_ms: int | None
    contacts: int
    avg_lead_score: float | None
    open_tickets: int
    pipeline_value: Decimal
    won_value: Decimal
    documents: int
    chunks: int


class Previous(BaseModel):
    conversations: int
    customer_messages: int
    grounded_rate: float | None
    handoff_rate: float | None
    avg_latency_ms: int | None


class AnalyticsOut(BaseModel):
    days: int
    totals: Totals
    previous: Previous
    daily: list[DayPoint]
    languages: list[Bucket]
    channels: list[Bucket]
    statuses: list[Bucket]
    tools: list[ToolUsage]
    heatmap: list[HeatCell]
    top_sources: list[SourceUsage]
    lead_scores: list[Bucket]
    tickets_by_priority: list[Bucket]
