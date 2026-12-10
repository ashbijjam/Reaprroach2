import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.agents.notification_agent import notification_coordinator_agent
from app.agents.recovery_agent import recovery_handoff_agent
from app.agents.verification_agent import verification_challenge_agent
from app.core.auth import AuthenticatedUser, get_current_user
from app.db.supabase_client import get_supabase_admin
from app.schemas.claims import (
    ClaimCreateRequest,
    ClaimResponse,
    ClaimSubmitAnswersRequest,
    ConfirmHandoffRequest,
)

router = APIRouter(prefix="/api/claims", tags=["claims"])


def _hydrate_claims(rows: list[dict[str, Any]]) -> list[ClaimResponse]:
    if not rows:
        return []
    admin = get_supabase_admin()
    match_ids = list({r["match_id"] for r in rows})
    matches = admin.table("matches").select("id, lost_item_id, found_item_id").in_("id", match_ids).execute().data or []
    matches_by_id = {m["id"]: m for m in matches}

    item_ids = list({m["lost_item_id"] for m in matches} | {m["found_item_id"] for m in matches})
    items = admin.table("items").select("id, title, location_name").in_("id", item_ids).execute().data or []
    items_by_id = {i["id"]: i for i in items}

    result: list[ClaimResponse] = []
    for row in rows:
        match = matches_by_id.get(row["match_id"], {})
        lost = items_by_id.get(match.get("lost_item_id"), {})
        found = items_by_id.get(match.get("found_item_id"), {})
        show_code = row["status"] in ("approved", "completed")
        result.append(
            ClaimResponse(
                id=row["id"],
                match_id=row["match_id"],
                claimant_id=row["claimant_id"],
                finder_id=row["finder_id"],
                questions=row.get("questions") or [],
                answers=row.get("answers") or [],
                evaluation=row.get("evaluation") or {},
                verification_score=row.get("verification_score"),
                status=row["status"],
                handoff_code=row.get("handoff_code") if show_code else None,
                handoff_location=row.get("handoff_location"),
                handoff_scheduled_at=row.get("handoff_scheduled_at"),
                recovered_at=row.get("recovered_at"),
                created_at=row["created_at"],
                updated_at=row["updated_at"],
                lost_item_title=lost.get("title"),
                found_item_title=found.get("title"),
                found_item_location=found.get("location_name"),
            )
        )
    return result


@router.post("", response_model=ClaimResponse, status_code=status.HTTP_201_CREATED)
async def start_claim(
    body: ClaimCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    correlation_id = str(uuid.uuid4())
    claim = verification_challenge_agent.initiate_claim(
        match_id=body.match_id,
        claimant_user_id=current_user.id,
        handoff_location=body.handoff_location or "Campus Security & Lost-and-Found Desk",
        correlation_id=correlation_id,
    )
    return _hydrate_claims([claim])[0]


@router.get("", response_model=list[ClaimResponse])
async def list_claims(current_user: AuthenticatedUser = Depends(get_current_user)):
    admin = get_supabase_admin()
    query = admin.table("verification_claims").select("*").order("created_at", desc=True)
    if current_user.role not in ("staff", "admin"):
        query = query.or_(f"claimant_id.eq.{current_user.id},finder_id.eq.{current_user.id}")
    rows = query.execute().data or []
    return _hydrate_claims(rows)


@router.post("/{claim_id}/answer", response_model=ClaimResponse)
async def submit_claim_answers(
    claim_id: str,
    body: ClaimSubmitAnswersRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    admin = get_supabase_admin()
    claim = admin.table("verification_claims").select("*").eq("id", claim_id).maybe_single().execute().data
    if not claim:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Claim not found.")
    if claim["claimant_id"] != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the claimant may submit answers.")
    if claim["status"] not in ("awaiting_answers", "rejected"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Claim cannot be answered in status '{claim['status']}'.",
        )

    correlation_id = str(uuid.uuid4())
    answers_payload = [a.model_dump() for a in body.answers]
    updated_claim, approved = verification_challenge_agent.evaluate_answers(
        claim=claim,
        answers=answers_payload,
        claimant_user_id=current_user.id,
        correlation_id=correlation_id,
    )

    if approved:
        updated_claim = recovery_handoff_agent.schedule_handoff(
            claim=updated_claim,
            actor_user_id=current_user.id,
            correlation_id=correlation_id,
        )
    else:
        notification_coordinator_agent.notify_user(
            user_id=claim["claimant_id"],
            notif_type="claim_rejected",
            title="Verification Needs More Detail",
            message="Your answers did not yet clear the ownership threshold. Review the feedback and try again.",
            correlation_id=correlation_id,
            actor_user_id=current_user.id,
            match_id=claim["match_id"],
            claim_id=claim["id"],
        )

    return _hydrate_claims([updated_claim])[0]


@router.post("/{claim_id}/confirm-handoff", response_model=ClaimResponse)
async def confirm_handoff(
    claim_id: str,
    body: ConfirmHandoffRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    admin = get_supabase_admin()
    claim = admin.table("verification_claims").select("*").eq("id", claim_id).maybe_single().execute().data
    if not claim:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Claim not found.")

    if (
        claim["finder_id"] != current_user.id
        and current_user.role not in ("staff", "admin")
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the finder or campus staff can confirm item handoff.",
        )

    correlation_id = str(uuid.uuid4())
    completed_claim = recovery_handoff_agent.confirm_handoff(
        claim=claim,
        submitted_code=body.handoff_code,
        actor_user_id=current_user.id,
        correlation_id=correlation_id,
    )
    return _hydrate_claims([completed_claim])[0]
