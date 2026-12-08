import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

Stage = Literal["new", "qualified", "proposal", "won", "lost"]
STAGES: tuple[str, ...] = ("new", "qualified", "proposal", "won", "lost")


class ContactOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str | None
    email: str | None
    phone: str | None
    lead_score: int | None
    summary: str | None
    next_action: str | None
    created_at: datetime


class ContactPatch(BaseModel):
    name: str | None = Field(default=None, max_length=200)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=40)


class DealOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    contact_id: uuid.UUID
    title: str
    stage: str
    value: Decimal | None
    created_at: datetime


class DealPatch(BaseModel):
    stage: Stage | None = None
    value: Decimal | None = Field(default=None, ge=0)
    title: str | None = Field(default=None, max_length=200)


class ContactDetail(ContactOut):
    deals: list[DealOut]
    conversation_ids: list[uuid.UUID]


class PipelineStage(BaseModel):
    stage: str
    count: int
    value: Decimal


class TicketOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    conversation_id: uuid.UUID | None
    subject: str
    priority: str
    status: str
    created_at: datetime


class TicketPatch(BaseModel):
    status: Literal["open", "resolved"]


class OrderIn(BaseModel):
    ref: str = Field(min_length=1, max_length=40, pattern=r"^[A-Za-z0-9-]+$")
    status: str = Field(max_length=30)
    eta: str | None = Field(default=None, max_length=40)
    total: Decimal | None = Field(default=None, ge=0)
