import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.core.deps import CurrentPrincipal
from app.llm.factory import get_chat_model, get_embeddings
from app.llm.ports import ChatModel, EmbeddingProvider
from app.modules.chat import service
from app.modules.chat.schemas import ConversationIn, ConversationOut, MessageIn, MessageOut

router = APIRouter(prefix="/conversations", tags=["chat"])
Embedder = Annotated[EmbeddingProvider, Depends(get_embeddings)]
Model = Annotated[ChatModel, Depends(get_chat_model)]


@router.post("", status_code=status.HTTP_201_CREATED)
async def start(p: CurrentPrincipal, body: ConversationIn) -> ConversationOut:
    return await service.start_conversation(p.tenant_id, body.channel)


@router.get("/{conversation_id}/messages")
async def messages(p: CurrentPrincipal, conversation_id: uuid.UUID) -> list[MessageOut]:
    return await service.list_messages(p.tenant_id, conversation_id)


@router.post("/{conversation_id}/messages")
async def send(
    p: CurrentPrincipal,
    conversation_id: uuid.UUID,
    body: MessageIn,
    embedder: Embedder,
    model: Model,
) -> MessageOut:
    return await service.reply(p.tenant_id, conversation_id, body.content, embedder, model)
