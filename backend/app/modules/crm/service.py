import uuid
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert

from app.core.errors import NotFound
from app.db.models import Contact, Conversation, Deal, Message, Order, Ticket
from app.db.session import tenant_session
from app.llm.ports import ChatModel
from app.modules.crm.schemas import (
    STAGES,
    ContactDetail,
    ContactOut,
    ContactPatch,
    DealOut,
    DealPatch,
    OrderIn,
    PipelineStage,
    TicketOut,
    TicketPatch,
)


async def list_contacts(tenant_id: uuid.UUID, q: str | None, limit: int) -> list[ContactOut]:
    async with tenant_session(tenant_id) as s:
        stmt = (
            select(Contact)
            .order_by(Contact.lead_score.desc().nulls_last(), Contact.created_at.desc())
            .limit(limit)
        )
        if q:
            like = f"%{q.replace('%', r'\%').replace('_', r'\_')}%"
            stmt = stmt.where(
                Contact.name.ilike(like) | Contact.email.ilike(like) | Contact.phone.ilike(like)
            )
        return [ContactOut.model_validate(c) for c in await s.scalars(stmt)]


async def get_contact(tenant_id: uuid.UUID, contact_id: uuid.UUID) -> ContactDetail:
    async with tenant_session(tenant_id) as s:
        c = await s.get(Contact, contact_id)
        if c is None:
            raise NotFound("Contact not found")
        deals = await s.scalars(
            select(Deal).where(Deal.contact_id == contact_id).order_by(Deal.created_at.desc())
        )
        convs = await s.scalars(
            select(Conversation.id).where(Conversation.contact_id == contact_id)
        )
        return ContactDetail(
            **ContactOut.model_validate(c).model_dump(),
            deals=[DealOut.model_validate(d) for d in deals],
            conversation_ids=list(convs),
        )


async def update_contact(
    tenant_id: uuid.UUID, contact_id: uuid.UUID, data: ContactPatch
) -> ContactOut:
    async with tenant_session(tenant_id) as s:
        c = await s.get(Contact, contact_id)
        if c is None:
            raise NotFound("Contact not found")
        for k, v in data.model_dump(exclude_unset=True).items():
            setattr(c, k, v.lower() if k == "email" and v else v)
        await s.flush()
        return ContactOut.model_validate(c)


async def score_contact(
    tenant_id: uuid.UUID, contact_id: uuid.UUID, model: ChatModel
) -> ContactOut:
    """AI lead scoring from all of the contact's conversations; moves the open deal forward."""
    async with tenant_session(tenant_id) as s:
        if await s.get(Contact, contact_id) is None:
            raise NotFound("Contact not found")
        rows = await s.execute(
            select(Message.role, Message.content)
            .join(Conversation, Conversation.id == Message.conversation_id)
            .where(Conversation.contact_id == contact_id)
            .order_by(Message.created_at)
            .limit(60)
        )
        transcript = "\n".join(f"{r}: {c}" for r, c in rows)

    result = await model.score_lead(transcript)

    async with tenant_session(tenant_id) as s:
        c = await s.get(Contact, contact_id)
        assert c is not None
        c.lead_score, c.summary, c.next_action = result.score, result.summary, result.next_action
        deal = await s.scalar(
            select(Deal)
            .where(Deal.contact_id == contact_id, Deal.stage.not_in(("won", "lost")))
            .order_by(Deal.created_at.desc())
        )
        # AI may only move a deal forward; won/lost stay human decisions.
        if (
            deal
            and result.stage not in ("won", "lost")
            and STAGES.index(result.stage) > STAGES.index(deal.stage)
        ):
            deal.stage = result.stage
        await s.flush()
        return ContactOut.model_validate(c)


async def list_deals(tenant_id: uuid.UUID, stage: str | None) -> list[DealOut]:
    async with tenant_session(tenant_id) as s:
        stmt = select(Deal).order_by(Deal.created_at.desc()).limit(500)
        if stage:
            stmt = stmt.where(Deal.stage == stage)
        return [DealOut.model_validate(d) for d in await s.scalars(stmt)]


async def update_deal(tenant_id: uuid.UUID, deal_id: uuid.UUID, data: DealPatch) -> DealOut:
    async with tenant_session(tenant_id) as s:
        d = await s.get(Deal, deal_id)
        if d is None:
            raise NotFound("Deal not found")
        for k, v in data.model_dump(exclude_unset=True).items():
            setattr(d, k, v)
        await s.flush()
        return DealOut.model_validate(d)


async def pipeline(tenant_id: uuid.UUID) -> list[PipelineStage]:
    async with tenant_session(tenant_id) as s:
        rows = dict(
            (stage, (count, value))
            for stage, count, value in await s.execute(
                select(Deal.stage, func.count(), func.coalesce(func.sum(Deal.value), 0)).group_by(
                    Deal.stage
                )
            )
        )
    return [
        PipelineStage(
            stage=st, count=rows.get(st, (0, 0))[0], value=Decimal(rows.get(st, (0, 0))[1])
        )
        for st in STAGES
    ]


async def list_tickets(tenant_id: uuid.UUID, status: str | None) -> list[TicketOut]:
    async with tenant_session(tenant_id) as s:
        stmt = select(Ticket).order_by(Ticket.created_at.desc()).limit(200)
        if status:
            stmt = stmt.where(Ticket.status == status)
        return [TicketOut.model_validate(t) for t in await s.scalars(stmt)]


async def update_ticket(tenant_id: uuid.UUID, ticket_id: uuid.UUID, data: TicketPatch) -> TicketOut:
    async with tenant_session(tenant_id) as s:
        t = await s.get(Ticket, ticket_id)
        if t is None:
            raise NotFound("Ticket not found")
        t.status = data.status
        await s.flush()
        return TicketOut.model_validate(t)


async def upsert_orders(tenant_id: uuid.UUID, orders: list[OrderIn]) -> int:
    """Idempotent sync endpoint for the business's store/ERP (keyed by order ref)."""
    if not orders:
        return 0
    async with tenant_session(tenant_id) as s:
        stmt = insert(Order).values(
            [
                {
                    "id": uuid.uuid4(),
                    "tenant_id": tenant_id,
                    "ref": o.ref.upper(),
                    "status": o.status,
                    "eta": o.eta,
                    "total": o.total,
                }
                for o in orders
            ]
        )
        await s.execute(
            stmt.on_conflict_do_update(
                index_elements=["tenant_id", "ref"],
                set_={
                    "status": stmt.excluded.status,
                    "eta": stmt.excluded.eta,
                    "total": stmt.excluded.total,
                },
            )
        )
    return len(orders)
