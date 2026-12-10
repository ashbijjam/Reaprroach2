from datetime import datetime
from typing import Any, List, Literal, Optional
from pydantic import BaseModel, Field


ReportType = Literal["lost", "found"]
ItemStatus = Literal["open", "matched", "verifying", "claim_approved", "recovered", "closed"]


class ItemCreateRequest(BaseModel):
    report_type: ReportType
    title: str = Field(..., min_length=3, max_length=160)
    description: str = Field(..., min_length=5, max_length=2500)
    category: str = Field(default="Other", max_length=60)
    brand: Optional[str] = Field(default=None, max_length=80)
    color: Optional[str] = Field(default=None, max_length=60)
    distinguishing_features: List[str] = Field(default_factory=list)
    location_name: str = Field(..., min_length=2, max_length=160)
    building: Optional[str] = Field(default=None, max_length=120)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    event_timestamp: datetime
    image_path: Optional[str] = Field(default=None, max_length=300)
    private_verification_facts: List[str] = Field(default_factory=list)


class ItemUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=160)
    description: Optional[str] = Field(default=None, min_length=5, max_length=2500)
    category: Optional[str] = Field(default=None, max_length=60)
    brand: Optional[str] = Field(default=None, max_length=80)
    color: Optional[str] = Field(default=None, max_length=60)
    location_name: Optional[str] = Field(default=None, max_length=160)
    status: Optional[ItemStatus] = None


class ItemPublicResponse(BaseModel):
    id: str
    user_id: str
    is_owner: bool = False
    report_type: ReportType
    title: str
    description: str
    category: str
    brand: Optional[str] = None
    color: Optional[str] = None
    distinguishing_features: List[str] = Field(default_factory=list)
    location_name: str
    building: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    event_timestamp: datetime
    status: ItemStatus
    image_path: Optional[str] = None
    image_signed_url: Optional[str] = None
    ai_analysis: dict[str, Any] = Field(default_factory=dict)
    # Only populated for item owner or staff
    private_verification_facts: Optional[List[str]] = None
    has_clip_embedding: bool = False
    created_at: datetime
    updated_at: datetime


class ItemSubmitPipelineResponse(BaseModel):
    item: ItemPublicResponse
    correlation_id: str
    matches_found: int
    match_ids: List[str] = Field(default_factory=list)
    agent_steps: List[dict[str, Any]] = Field(default_factory=list)
