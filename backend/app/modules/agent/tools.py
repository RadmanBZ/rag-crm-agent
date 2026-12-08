"""Tools the agent can call. Each tool = JSON-schema spec + async handler.

Handlers run inside the caller's tenant-scoped transaction, so RLS still applies to anything
a tool reads or writes, and a tool can never touch another tenant's data even if the model
passes a forged id.
"""

import re
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Contact, Conversation, Deal, Order, Ticket
from app.llm.ports import ToolCall, ToolSpec

MAX_TOOL_CALLS = 3


@dataclass(frozen=True, slots=True)
class ToolContext:
    session: AsyncSession
    tenant_id: uuid.UUID
    conversation_id: uuid.UUID


@dataclass(frozen=True, slots=True)
class ToolResult:
    name: str
    args: dict[str, Any]
    ok: bool
    data: dict[str, Any]

    def as_source_text(self) -> str:
        status = "result" if self.ok else "error"
        fields = ", ".join(f"{k}: {v}" for k, v in self.data.items())
        return f"Tool {self.name} {status}: {fields}"


Handler = Callable[[ToolContext, dict[str, Any]], Awaitable[dict[str, Any]]]


def _clean(value: Any, limit: int) -> str | None:
    if value is None:
        return None
    s = str(value).strip()
    return s[:limit] or None


async def get_order_status(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    ref = re.sub(r"[^A-Za-z0-9-]", "", str(args.get("order_ref", ""))).upper()
    if not ref:
        raise ValueError("order_ref is required")
    order = await ctx.session.scalar(
        select(Order).where(or_(Order.ref == ref, Order.ref == ref.replace("-", "")))
    )
    if order is None:
        return {"order_ref": ref, "found": False}
    return {
        "order_ref": order.ref,
        "found": True,
        "status": order.status,
        "eta": order.eta or "unknown",
        "total": str(order.total or ""),
    }


async def create_ticket(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    subject = _clean(args.get("subject"), 200)
    if not subject:
        raise ValueError("subject is required")
    priority = (
        args.get("priority") if args.get("priority") in {"low", "normal", "high"} else "normal"
    )
    ticket = Ticket(
        tenant_id=ctx.tenant_id,
        conversation_id=ctx.conversation_id,
        subject=subject,
        priority=priority,
        status="open",
    )
    ctx.session.add(ticket)
    await ctx.session.flush()
    return {"ticket_id": str(ticket.id)[:8], "priority": priority, "status": "open"}


async def capture_lead(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    """Upsert a contact by email/phone, link it to the conversation, open a deal."""
    email = _clean(args.get("email"), 320)
    email = email.lower() if email else None
    phone = re.sub(r"[^\d+]", "", str(args.get("phone") or "")) or None
    if not email and not phone:
        raise ValueError("email or phone is required")
    name = _clean(args.get("name"), 200)
    interest = _clean(args.get("interest"), 200) or "New enquiry"

    conds = [
        c
        for c in (
            Contact.email == email if email else None,
            Contact.phone == phone if phone else None,
        )
        if c is not None
    ]
    contact = await ctx.session.scalar(select(Contact).where(or_(*conds)))
    created = contact is None
    if contact is None:
        contact = Contact(tenant_id=ctx.tenant_id, name=name, email=email, phone=phone)
        ctx.session.add(contact)
        await ctx.session.flush()
    else:
        contact.name = contact.name or name
        contact.email = contact.email or email
        contact.phone = contact.phone or phone

    conv = await ctx.session.get(Conversation, ctx.conversation_id)
    if conv is not None:
        conv.contact_id = contact.id
    ctx.session.add(
        Deal(tenant_id=ctx.tenant_id, contact_id=contact.id, title=interest, stage="new")
    )
    return {"contact_saved": True, "new_contact": created}


@dataclass(frozen=True, slots=True)
class Tool:
    spec: ToolSpec
    handler: Handler


REGISTRY: dict[str, Tool] = {
    t.spec.name: t
    for t in (
        Tool(
            ToolSpec(
                name="get_order_status",
                description="Look up the status and delivery estimate of an order by reference.",
                parameters={
                    "type": "object",
                    "properties": {
                        "order_ref": {
                            "type": "string",
                            "description": "Order reference, e.g. NH-1042",
                        },
                    },
                    "required": ["order_ref"],
                },
            ),
            get_order_status,
        ),
        Tool(
            ToolSpec(
                name="create_ticket",
                description="Open a support ticket for a problem the team must handle "
                "(damaged item, complaint, refund request).",
                parameters={
                    "type": "object",
                    "properties": {
                        "subject": {"type": "string"},
                        "priority": {"type": "string", "enum": ["low", "normal", "high"]},
                    },
                    "required": ["subject"],
                },
            ),
            create_ticket,
        ),
        Tool(
            ToolSpec(
                name="capture_lead",
                description="Save the customer's contact details when they share an email or phone "
                "number and show buying interest.",
                parameters={
                    "type": "object",
                    "properties": {
                        "name": {"type": "string"},
                        "email": {"type": "string"},
                        "phone": {"type": "string"},
                        "interest": {"type": "string", "description": "What they want to buy"},
                    },
                },
            ),
            capture_lead,
        ),
    )
}


def specs() -> list[ToolSpec]:
    return [t.spec for t in REGISTRY.values()]


async def execute(ctx: ToolContext, calls: list[ToolCall]) -> list[ToolResult]:
    """Run at most MAX_TOOL_CALLS known tools. Unknown tools and bad arguments become error
    results the model can read, never exceptions that break the conversation."""
    results: list[ToolResult] = []
    for call in calls[:MAX_TOOL_CALLS]:
        tool = REGISTRY.get(call.name)
        if tool is None:
            results.append(ToolResult(call.name, call.args, False, {"error": "unknown tool"}))
            continue
        try:
            async with ctx.session.begin_nested():
                data = await tool.handler(ctx, call.args)
            results.append(ToolResult(call.name, call.args, True, data))
        except ValueError as e:
            results.append(ToolResult(call.name, call.args, False, {"error": str(e)}))
    return results
