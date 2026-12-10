from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.supabase_client import get_supabase_admin
from app.schemas.audit import AuditLogResponse

router = APIRouter(prefix="/api/audit", tags=["audit"])


@router.get("", response_model=list[AuditLogResponse])
async def list_audit_logs(
    correlation_id: Optional[str] = Query(default=None),
    item_id: Optional[str] = Query(default=None),
    limit: int = Query(default=60, ge=1, le=200),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    admin = get_supabase_admin()
    query = admin.table("agent_audit_logs").select("*").order("created_at", desc=True).limit(limit)
    if correlation_id:
        query = query.eq("correlation_id", correlation_id)
    if item_id:
        query = query.eq("item_id", item_id)

    rows = query.execute().data or []

    if current_user.role in ("staff", "admin"):
        return [AuditLogResponse(**r) for r in rows]

    # Non-staff users see audit entries for their own items, matches, or actor actions
    user_items = (
        admin.table("items").select("id").eq("user_id", current_user.id).execute().data or []
    )
    user_item_ids = {i["id"] for i in user_items}

    user_matches = []
    if user_item_ids:
        id_list = ",".join(user_item_ids)
        user_matches = (
            admin.table("matches")
            .select("id")
            .or_(f"lost_item_id.in.({id_list}),found_item_id.in.({id_list})")
            .execute()
            .data
            or []
        )
    user_match_ids = {m["id"] for m in user_matches}

    filtered = [
        r
        for r in rows
        if r.get("actor_user_id") == current_user.id
        or r.get("item_id") in user_item_ids
        or r.get("match_id") in user_match_ids
    ]
    return [AuditLogResponse(**r) for r in filtered]
