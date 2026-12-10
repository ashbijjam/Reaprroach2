from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class AuditLogResponse(BaseModel):
    id: str
    correlation_id: str
    actor_user_id: Optional[str] = None
    item_id: Optional[str] = None
    match_id: Optional[str] = None
    claim_id: Optional[str] = None
    agent_name: str
    action: str
    input_summary: dict[str, Any] = Field(default_factory=dict)
    output_summary: dict[str, Any] = Field(default_factory=dict)
    status: Literal["started", "completed", "failed"]
    duration_ms: Optional[int] = None
    created_at: datetime


class NotificationResponse(BaseModel):
    id: str
    user_id: str
    match_id: Optional[str] = None
    claim_id: Optional[str] = None
    type: str
    title: str
    message: str
    is_read: bool
    created_at: datetime
