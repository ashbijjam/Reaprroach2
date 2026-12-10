import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.agents.audit_logger import write_audit_log
from app.agents.matching_agent import matching_detective_agent
from app.agents.notification_agent import notification_coordinator_agent
from app.api.items import serialize_item
from app.core.auth import AuthenticatedUser, get_current_user
from app.db.supabase_client import get_supabase_admin
from app.schemas.matches import MatchResponse, RunMatchingResponse

router = APIRouter(prefix="/api/matches", tags=["matches"])


def _hydrate_matches(rows: list[dict[str, Any]], current_user: AuthenticatedUser) -> list[MatchResponse]:
    if not rows:
        return []
    admin = get_supabase_admin()
    item_ids = list({r["lost_item_id"] for r in rows} | {r["found_item_id"] for r in rows})
    items_res = admin.table("items").select("*").in_("id", item_ids).execute()
    items_by_id = {item["id"]: serialize_item(item, current_user) for item in (items_res.data or [])}

    hydrated: list[MatchResponse] = []
    for row in rows:
        lost_item = items_by_id.get(row["lost_item_id"])
        found_item = items_by_id.get(row["found_item_id"])
        # Enforce visibility: non-staff users only see matches involving at least one of their items
        if current_user.role not in ("staff", "admin"):
            owns_lost = lost_item and lost_item.user_id == current_user.id
            owns_found = found_item and found_item.user_id == current_user.id
            if not (owns_lost or owns_found):
                continue

        hydrated.append(
            MatchResponse(
                id=row["id"],
                lost_item_id=row["lost_item_id"],
                found_item_id=row["found_item_id"],
                visual_score=row["visual_score"],
                semantic_score=row["semantic_score"],
                spatiotemporal_score=row["spatiotemporal_score"],
                composite_score=row["composite_score"],
                confidence_tier=row["confidence_tier"],
                explanation=row["explanation"],
                matching_signals=row.get("matching_signals") or {},
                status=row["status"],
                created_at=row["created_at"],
                updated_at=row["updated_at"],
                lost_item=lost_item,
                found_item=found_item,
            )
        )
    return hydrated


@router.get("", response_model=list[MatchResponse])
async def list_matches(
    tier: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    admin = get_supabase_admin()
    query = admin.table("matches").select("*").order("composite_score", desc=True).limit(limit)
    if tier in ("high", "medium", "low"):
        query = query.eq("confidence_tier", tier)
    rows = query.execute().data or []
    return _hydrate_matches(rows, current_user)


@router.post("/run/{item_id}", response_model=RunMatchingResponse)
async def run_matching_for_item(
    item_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    admin = get_supabase_admin()
    item_res = admin.table("items").select("*").eq("id", item_id).maybe_single().execute()
    item = item_res.data
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found.")

    if item["user_id"] != current_user.id and current_user.role not in ("staff", "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to run matching on this item.")

    correlation_id = str(uuid.uuid4())
    matches = matching_detective_agent.run(
        source_item=item,
        correlation_id=correlation_id,
        actor_user_id=current_user.id,
    )
    notification_coordinator_agent.notify_matches(
        matches=matches,
        correlation_id=correlation_id,
        actor_user_id=current_user.id,
    )

    return RunMatchingResponse(
        item_id=item_id,
        correlation_id=correlation_id,
        matches_created_or_updated=len(matches),
        matches=_hydrate_matches(matches, current_user),
    )


@router.post("/{match_id}/dismiss", response_model=MatchResponse)
async def dismiss_match(
    match_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    admin = get_supabase_admin()
    match = admin.table("matches").select("*").eq("id", match_id).maybe_single().execute().data
    if not match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found.")

    items_res = (
        admin.table("items")
        .select("id, user_id")
        .in_("id", [match["lost_item_id"], match["found_item_id"]])
        .execute()
    )
    owner_ids = {r["user_id"] for r in (items_res.data or [])}
    if current_user.id not in owner_ids and current_user.role not in ("staff", "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to dismiss this match.")

    updated = admin.table("matches").update({"status": "rejected"}).eq("id", match_id).execute().data[0]
    write_audit_log(
        correlation_id=str(uuid.uuid4()),
        agent_name="MatchingDetectiveAgent",
        action="dismiss_match",
        status="completed",
        actor_user_id=current_user.id,
        match_id=match_id,
        output_summary={"status": "rejected"},
    )
    return _hydrate_matches([updated], current_user)[0]
