import uuid
from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.core.deps import CurrentPrincipal
from app.modules.chat.schemas import MessageOut
from app.modules.inbox import service
from app.modules.inbox.schemas import AgentReplyIn, InboxItem, StatusIn

router = APIRouter(prefix="/inbox", tags=["inbox"])


@router.get("")
async def inbox(
    p: CurrentPrincipal, status: str | None = None, limit: Annotated[int, Query(le=200)] = 50
) -> list[InboxItem]:
    return await service.list_inbox(p.tenant_id, status, limit)


@router.post("/{conversation_id}/reply")
async def reply(p: CurrentPrincipal, conversation_id: uuid.UUID, body: AgentReplyIn) -> MessageOut:
    return await service.agent_reply(p, conversation_id, body.content)


@router.post("/{conversation_id}/status", status_code=status.HTTP_204_NO_CONTENT)
async def set_status(p: CurrentPrincipal, conversation_id: uuid.UUID, body: StatusIn) -> Response:
    await service.set_status(p.tenant_id, conversation_id, body.status)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
