import time
import uuid

from sqlalchemy import select

from app.core.errors import NotFound
from app.core.logging import log
from app.db.models import Conversation, Message, Tenant
from app.db.session import tenant_session
from app.llm.ports import ChatModel, EmbeddingProvider
from app.modules.chat.prompting import (
    SYSTEM_PROMPT,
    build_prompt,
    fallback_text,
    resolve_citations,
)
from app.modules.chat.schemas import ConversationOut, MessageOut
from app.modules.knowledge.service import retrieve


async def start_conversation(tenant_id: uuid.UUID, channel: str) -> ConversationOut:
    async with tenant_session(tenant_id) as s:
        conv = Conversation(id=uuid.uuid4(), tenant_id=tenant_id, channel=channel, status="bot")
        s.add(conv)
        await s.flush()
        await s.refresh(conv)
        return ConversationOut.model_validate(conv)


async def list_messages(tenant_id: uuid.UUID, conversation_id: uuid.UUID) -> list[MessageOut]:
    async with tenant_session(tenant_id) as s:
        if await s.get(Conversation, conversation_id) is None:
            raise NotFound("Conversation not found")
        rows = await s.scalars(
            select(Message)
            .where(Message.conversation_id == conversation_id)
            .order_by(Message.created_at, Message.id)
        )
        return [MessageOut.model_validate(m) for m in rows]


async def reply(
    tenant_id: uuid.UUID,
    conversation_id: uuid.UUID,
    text: str,
    embedder: EmbeddingProvider,
    model: ChatModel,
) -> MessageOut:
    """Store the customer message, answer it from the knowledge base, store the answer.

    The LLM call happens outside any DB transaction so a slow model never holds a connection.
    """
    async with tenant_session(tenant_id) as s:
        conv = await s.get(Conversation, conversation_id)
        if conv is None:
            raise NotFound("Conversation not found")
        tenant = await s.get(Tenant, tenant_id)
        history_rows = (
            await s.scalars(
                select(Message)
                .where(Message.conversation_id == conversation_id)
                .order_by(Message.created_at.desc())
                .limit(6)
            )
        ).all()
        s.add(
            Message(
                tenant_id=tenant_id,
                conversation_id=conversation_id,
                role="user",
                content=text,
                citations=[],
                meta={},
            )
        )
        handed_off = conv.status == "human"

    if handed_off:
        # A person owns the thread now; the bot stays quiet.
        return MessageOut(
            id=uuid.uuid4(),
            role="system",
            content="",
            citations=[],
            meta={"handed_off": True},
            created_at=conv.created_at,
        )

    started = time.perf_counter()
    sources = await retrieve(tenant_id, text, embedder)
    history = [(m.role, m.content) for m in reversed(history_rows)]
    answer = await model.grounded_answer(
        SYSTEM_PROMPT.format(business=tenant.name if tenant else "the business"),
        build_prompt(text, sources, history),
    )
    citations = resolve_citations(answer, sources)
    grounded = answer.answerable and bool(citations)
    content = answer.answer if grounded else fallback_text(answer.language)
    needs_human = answer.needs_human or not grounded
    latency_ms = round((time.perf_counter() - started) * 1000)

    async with tenant_session(tenant_id) as s:
        msg = Message(
            tenant_id=tenant_id,
            conversation_id=conversation_id,
            role="assistant",
            content=content,
            citations=citations if grounded else [],
            meta={
                "grounded": grounded,
                "needs_human": needs_human,
                "language": answer.language,
                "latency_ms": latency_ms,
                "retrieved": len(sources),
            },
        )
        s.add(msg)
        if needs_human:
            conv = await s.get(Conversation, conversation_id)
            if conv is not None:
                conv.status = "human"
        await s.flush()
        await s.refresh(msg)
        log.info(
            "chat.replied",
            conversation_id=str(conversation_id),
            grounded=grounded,
            latency_ms=latency_ms,
        )
        return MessageOut.model_validate(msg)
