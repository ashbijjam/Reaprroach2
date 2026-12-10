from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

from app.schemas.items import ItemPublicResponse

ConfidenceTier = Literal["high", "medium", "low"]
MatchStatus = Literal["candidate", "notified", "verifying", "verified", "rejected", "recovered"]


class MatchResponse(BaseModel):
    id: str
    lost_item_id: str
    found_item_id: str
    visual_score: float
    semantic_score: float
    spatiotemporal_score: float
    composite_score: float
    confidence_tier: ConfidenceTier
    explanation: str
    matching_signals: dict[str, Any] = Field(default_factory=dict)
    status: MatchStatus
    created_at: datetime
    updated_at: datetime
    lost_item: Optional[ItemPublicResponse] = None
    found_item: Optional[ItemPublicResponse] = None


class RunMatchingResponse(BaseModel):
    item_id: str
    correlation_id: str
    matches_created_or_updated: int
    matches: list[MatchResponse] = Field(default_factory=list)
