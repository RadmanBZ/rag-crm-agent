import uuid

from sqlalchemy import func, select

from app.core.errors import NotFound
from app.core.security import Principal
from app.db.models import Contact, Conversation, Message
from app.db.session import tenant_session
from app.modules.chat.schemas import MessageOut
from app.modules.inbox.schemas import InboxItem


async def list_inbox(tenant_id: uuid.UUID, status: str | None, limit: int) -> list[InboxItem]:
    """Conversations with their latest message, newest activity first (one query)."""
    last = select(
        Message.conversation_id,
        Message.content,
        Message.created_at,
        func.row_number()
        .over(partition_by=Message.conversation_id, order_by=Message.created_at.desc())
        .label("rn"),
    ).subquery()
    stmt = (
        select(Conversation, Contact.name, last.c.content, last.c.created_at)
        .outerjoin(Contact, Contact.id == Conversation.contact_id)
        .outerjoin(last, (last.c.conversation_id == Conversation.id) & (last.c.rn == 1))
        .order_by(Conversation.updated_at.desc())
        .limit(limit)
    )
    if status:
        stmt = stmt.where(Conversation.status == status)
    async with tenant_session(tenant_id) as s:
        return [
            InboxItem(
                conversation_id=c.id,
                channel=c.channel,
                status=c.status,
                assignee_id=c.assignee_id,
                contact_id=c.contact_id,
                contact_name=name,
                last_message=content,
                last_message_at=at,
                updated_at=c.updated_at,
            )
            for c, name, content, at in await s.execute(stmt)
        ]


async def agent_reply(p: Principal, conversation_id: uuid.UUID, content: str) -> MessageOut:
    """A human replies: the conversation is assigned to them and the bot stays out."""
    async with tenant_session(p.tenant_id) as s:
        conv = await s.get(Conversation, conversation_id)
        if conv is None:
            raise NotFound("Conversation not found")
        conv.status, conv.assignee_id = "human", p.user_id
        msg = Message(
            tenant_id=p.tenant_id,
            conversation_id=conversation_id,
            role="agent",
            content=content,
            citations=[],
            meta={"author_id": str(p.user_id)},
        )
        s.add(msg)
        await s.flush()
        await s.refresh(msg)
        return MessageOut.model_validate(msg)


async def set_status(tenant_id: uuid.UUID, conversation_id: uuid.UUID, status: str) -> None:
    async with tenant_session(tenant_id) as s:
        conv = await s.get(Conversation, conversation_id)
        if conv is None:
            raise NotFound("Conversation not found")
        conv.status = status
        if status == "bot":
            conv.assignee_id = None
