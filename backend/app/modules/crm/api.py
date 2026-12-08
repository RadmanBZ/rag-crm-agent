import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.core.deps import CurrentPrincipal
from app.llm.factory import get_chat_model
from app.llm.ports import ChatModel
from app.modules.crm import service
from app.modules.crm.schemas import (
    ContactDetail,
    ContactOut,
    ContactPatch,
    DealOut,
    DealPatch,
    OrderIn,
    PipelineStage,
    Stage,
    TicketOut,
    TicketPatch,
)

router = APIRouter(prefix="/crm", tags=["crm"])
Model = Annotated[ChatModel, Depends(get_chat_model)]


@router.get("/contacts")
async def contacts(
    p: CurrentPrincipal, q: str | None = None, limit: Annotated[int, Query(le=200)] = 50
) -> list[ContactOut]:
    return await service.list_contacts(p.tenant_id, q, limit)


@router.get("/contacts/{contact_id}")
async def contact(p: CurrentPrincipal, contact_id: uuid.UUID) -> ContactDetail:
    return await service.get_contact(p.tenant_id, contact_id)


@router.patch("/contacts/{contact_id}")
async def patch_contact(
    p: CurrentPrincipal, contact_id: uuid.UUID, body: ContactPatch
) -> ContactOut:
    return await service.update_contact(p.tenant_id, contact_id, body)


@router.post("/contacts/{contact_id}/score")
async def score(p: CurrentPrincipal, contact_id: uuid.UUID, model: Model) -> ContactOut:
    return await service.score_contact(p.tenant_id, contact_id, model)


@router.get("/deals")
async def deals(p: CurrentPrincipal, stage: Stage | None = None) -> list[DealOut]:
    return await service.list_deals(p.tenant_id, stage)


@router.patch("/deals/{deal_id}")
async def patch_deal(p: CurrentPrincipal, deal_id: uuid.UUID, body: DealPatch) -> DealOut:
    return await service.update_deal(p.tenant_id, deal_id, body)


@router.get("/pipeline")
async def pipeline(p: CurrentPrincipal) -> list[PipelineStage]:
    return await service.pipeline(p.tenant_id)


@router.get("/tickets")
async def tickets(p: CurrentPrincipal, status: str | None = None) -> list[TicketOut]:
    return await service.list_tickets(p.tenant_id, status)


@router.patch("/tickets/{ticket_id}")
async def patch_ticket(p: CurrentPrincipal, ticket_id: uuid.UUID, body: TicketPatch) -> TicketOut:
    return await service.update_ticket(p.tenant_id, ticket_id, body)


@router.put("/orders")
async def sync_orders(p: CurrentPrincipal, body: list[OrderIn]) -> dict[str, int]:
    return {"upserted": await service.upsert_orders(p.tenant_id, body)}
