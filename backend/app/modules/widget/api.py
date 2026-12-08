"""Public, unauthenticated endpoints used by the embeddable chat widget on a business's site.

* The site embeds its public `widget_key` (like a Stripe publishable key).
* Starting a conversation returns a short-lived visitor token bound to that one conversation,
  so a visitor can only read and write their own thread.
"""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

import jwt
from fastapi import APIRouter, Depends, Header, Request, status
from pydantic import BaseModel
from sqlalchemy import select

from app.core.config import get_settings
from app.core.errors import NotFound, Unauthorized
from app.core.ratelimit import TokenBucket
from app.db.models import Tenant
from app.db.session import system_session
from app.llm.factory import get_chat_model, get_embeddings
from app.llm.ports import ChatModel, EmbeddingProvider
from app.modules.chat import service as chat
from app.modules.chat.schemas import MessageIn, MessageOut

router = APIRouter(prefix="/public", tags=["widget"])
_start_limit = TokenBucket(rate_per_min=5, burst=5)
_msg_limit = TokenBucket(rate_per_min=12, burst=6)
_AUD = "widget"


class WidgetSession(BaseModel):
    conversation_id: uuid.UUID
    visitor_token: str
    business_name: str


def _issue(tenant_id: uuid.UUID, conversation_id: uuid.UUID) -> str:
    now = datetime.now(UTC)
    claims = {
        "tid": str(tenant_id),
        "cid": str(conversation_id),
        "aud": _AUD,
        "iat": now,
        "exp": now + timedelta(days=7),
    }
    return jwt.encode(claims, get_settings().jwt_secret.get_secret_value(), algorithm="HS256")


def _visitor(
    conversation_id: uuid.UUID, x_visitor_token: Annotated[str | None, Header()] = None
) -> uuid.UUID:
    if not x_visitor_token:
        raise Unauthorized("Missing visitor token")
    try:
        c = jwt.decode(
            x_visitor_token,
            get_settings().jwt_secret.get_secret_value(),
            algorithms=["HS256"],
            audience=_AUD,
        )
    except jwt.PyJWTError as e:
        raise Unauthorized("Invalid visitor token") from e
    if c.get("cid") != str(conversation_id):
        raise Unauthorized("Token does not match this conversation")
    return uuid.UUID(c["tid"])


VisitorTenant = Annotated[uuid.UUID, Depends(_visitor)]


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


@router.post("/{widget_key}/conversations", status_code=status.HTTP_201_CREATED)
async def start(widget_key: str, request: Request) -> WidgetSession:
    _start_limit.hit(f"{widget_key}:{_client_ip(request)}")
    async with system_session() as s:
        tenant = await s.scalar(select(Tenant).where(Tenant.widget_key == widget_key))
    if tenant is None:
        raise NotFound("Unknown widget key")
    conv = await chat.start_conversation(tenant.id, "web")
    return WidgetSession(
        conversation_id=conv.id, visitor_token=_issue(tenant.id, conv.id), business_name=tenant.name
    )


@router.get("/conversations/{conversation_id}/messages")
async def history(conversation_id: uuid.UUID, tenant_id: VisitorTenant) -> list[MessageOut]:
    return await chat.list_messages(tenant_id, conversation_id)


@router.post("/conversations/{conversation_id}/messages")
async def send(
    conversation_id: uuid.UUID,
    body: MessageIn,
    tenant_id: VisitorTenant,
    request: Request,
    embedder: Annotated[EmbeddingProvider, Depends(get_embeddings)],
    model: Annotated[ChatModel, Depends(get_chat_model)],
) -> MessageOut:
    _msg_limit.hit(f"{conversation_id}:{_client_ip(request)}")
    return await chat.reply(tenant_id, conversation_id, body.content, embedder, model)
