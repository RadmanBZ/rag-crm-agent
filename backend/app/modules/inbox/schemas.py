import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class InboxItem(BaseModel):
    conversation_id: uuid.UUID
    channel: str
    status: str
    assignee_id: uuid.UUID | None
    contact_id: uuid.UUID | None
    contact_name: str | None
    last_message: str | None
    last_message_at: datetime | None
    updated_at: datetime


class AgentReplyIn(BaseModel):
    content: str = Field(min_length=1, max_length=4000)


class StatusIn(BaseModel):
    status: Literal["bot", "human", "closed"]
