from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.supabase_client import get_supabase_admin
from app.schemas.audit import NotificationResponse

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationResponse])
async def list_notifications(current_user: AuthenticatedUser = Depends(get_current_user)):
    admin = get_supabase_admin()
    rows = (
        admin.table("notifications")
        .select("*")
        .eq("user_id", current_user.id)
        .order("created_at", desc=True)
        .limit(40)
        .execute()
        .data
        or []
    )
    return [NotificationResponse(**r) for r in rows]


@router.post("/{notification_id}/read", response_model=NotificationResponse)
async def mark_notification_read(
    notification_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    admin = get_supabase_admin()
    existing = (
        admin.table("notifications")
        .select("*")
        .eq("id", notification_id)
        .eq("user_id", current_user.id)
        .maybe_single()
        .execute()
        .data
    )
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    updated = (
        admin.table("notifications")
        .update({"is_read": True})
        .eq("id", notification_id)
        .execute()
        .data[0]
    )
    return NotificationResponse(**updated)


@router.post("/read-all")
async def mark_all_read(current_user: AuthenticatedUser = Depends(get_current_user)):
    admin = get_supabase_admin()
    admin.table("notifications").update({"is_read": True}).eq("user_id", current_user.id).eq(
        "is_read", False
    ).execute()
    return {"ok": True}
