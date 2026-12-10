from datetime import datetime
from typing import Any, List, Literal, Optional
from pydantic import BaseModel, Field


ClaimStatus = Literal[
    "pending_questions",
    "awaiting_answers",
    "under_review",
    "approved",
    "rejected",
    "completed",
]


class ClaimCreateRequest(BaseModel):
    match_id: str
    handoff_location: Optional[str] = Field(default="Campus Security & Lost-and-Found Desk", max_length=180)


class ChallengeQuestion(BaseModel):
    id: str
    prompt: str
    hint: Optional[str] = None
    focus_attribute: str


class ClaimAnswerItem(BaseModel):
    question_id: str
    answer: str = Field(..., min_length=1, max_length=800)


class ClaimSubmitAnswersRequest(BaseModel):
    answers: List[ClaimAnswerItem] = Field(..., min_length=1)


class ConfirmHandoffRequest(BaseModel):
    handoff_code: str = Field(..., min_length=4, max_length=12)
    notes: Optional[str] = Field(default=None, max_length=500)


class ClaimResponse(BaseModel):
    id: str
    match_id: str
    claimant_id: str
    finder_id: str
    questions: List[dict[str, Any]] = Field(default_factory=list)
    answers: List[dict[str, Any]] = Field(default_factory=list)
    evaluation: dict[str, Any] = Field(default_factory=dict)
    verification_score: Optional[float] = None
    status: ClaimStatus
    handoff_code: Optional[str] = None
    handoff_location: Optional[str] = None
    handoff_scheduled_at: Optional[datetime] = None
    recovered_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    lost_item_title: Optional[str] = None
    found_item_title: Optional[str] = None
    found_item_location: Optional[str] = None
