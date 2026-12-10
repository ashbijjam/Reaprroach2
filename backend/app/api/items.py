import uuid
from typing import Any, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status

from app.agents.orchestrator import run_intake_and_match_pipeline
from app.core.auth import AuthenticatedUser, get_current_user
from app.core.config import get_settings
from app.db.supabase_client import create_signed_image_url, get_supabase_admin
from app.schemas.items import (
    ItemCreateRequest,
    ItemPublicResponse,
    ItemSubmitPipelineResponse,
    ItemUpdateRequest,
)

router = APIRouter(prefix="/api/items", tags=["items"])

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}
MAX_IMAGE_BYTES = 10 * 1024 * 1024


def serialize_item(row: dict[str, Any], current_user: AuthenticatedUser) -> ItemPublicResponse:
    """Project an item row safely, signing private images and protecting hidden verification facts."""
    is_owner = row.get("user_id") == current_user.id
    is_staff = current_user.role in ("staff", "admin")
    signed_url = create_signed_image_url(row.get("image_path"))

    return ItemPublicResponse(
        id=row["id"],
        user_id=row["user_id"],
        is_owner=is_owner,
        report_type=row["report_type"],
        title=row["title"],
        description=row["description"],
        category=row.get("category") or "Other",
        brand=row.get("brand"),
        color=row.get("color"),
        distinguishing_features=row.get("distinguishing_features") or [],
        location_name=row["location_name"],
        building=row.get("building"),
        latitude=row.get("latitude"),
        longitude=row.get("longitude"),
        event_timestamp=row["event_timestamp"],
        status=row["status"],
        image_path=row.get("image_path"),
        image_signed_url=signed_url,
        ai_analysis=row.get("ai_analysis") or {},
        private_verification_facts=(
            row.get("private_verification_facts") or [] if (is_owner or is_staff) else None
        ),
        has_clip_embedding=bool(row.get("clip_embedding")),
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


@router.post("/upload")
async def upload_item_image(
    file: UploadFile = File(...),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Upload an item photo into the user's private folder inside `item-images`."""
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only JPEG, PNG, and WebP images are supported.",
        )

    payload = await file.read()
    if not payload or len(payload) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image must be non-empty and under 10 MB.",
        )

    ext = ALLOWED_IMAGE_TYPES[content_type]
    object_path = f"{current_user.id}/{uuid.uuid4()}.{ext}"
    settings = get_settings()
    admin = get_supabase_admin()

    admin.storage.from_(settings.supabase_storage_bucket).upload(
        path=object_path,
        file=payload,
        file_options={"content-type": content_type, "upsert": "false"},
    )
    signed_url = create_signed_image_url(object_path)
    return {"image_path": object_path, "signed_url": signed_url}


@router.post("", response_model=ItemSubmitPipelineResponse, status_code=status.HTTP_201_CREATED)
async def create_item_report(
    body: ItemCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Submit a lost or found report and run the auditable Intake + Matching + Notification pipeline."""
    if body.image_path and not body.image_path.startswith(f"{current_user.id}/"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Image path must belong to your private storage folder.",
        )

    admin = get_supabase_admin()
    insert_payload = {
        "user_id": current_user.id,
        "report_type": body.report_type,
        "title": body.title,
        "description": body.description,
        "category": body.category,
        "brand": body.brand,
        "color": body.color,
        "distinguishing_features": body.distinguishing_features,
        "location_name": body.location_name,
        "building": body.building,
        "latitude": body.latitude,
        "longitude": body.longitude,
        "event_timestamp": body.event_timestamp.isoformat(),
        "image_path": body.image_path,
        "private_verification_facts": body.private_verification_facts,
        "status": "open",
    }

    created = admin.table("items").insert(insert_payload).execute()
    if not created.data:
        raise HTTPException(status_code=500, detail="Failed to persist item report.")
    item_row = created.data[0]

    enriched_item, matches, correlation_id, steps = run_intake_and_match_pipeline(
        item=item_row,
        actor_user_id=current_user.id,
    )

    return ItemSubmitPipelineResponse(
        item=serialize_item(enriched_item, current_user),
        correlation_id=correlation_id,
        matches_found=len(matches),
        match_ids=[m["id"] for m in matches],
        agent_steps=steps,
    )


@router.get("", response_model=list[ItemPublicResponse])
async def list_items(
    report_type: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = Query(default=None),
    mine: bool = Query(default=False),
    search: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    admin = get_supabase_admin()
    query = admin.table("items").select("*").order("created_at", desc=True).limit(limit)

    if report_type in ("lost", "found"):
        query = query.eq("report_type", report_type)
    if status_filter:
        query = query.eq("status", status_filter)
    if category and category != "All":
        query = query.eq("category", category)
    if mine:
        query = query.eq("user_id", current_user.id)

    rows = query.execute().data or []
    if search and search.strip():
        needle = search.strip().lower()
        rows = [
            r
            for r in rows
            if needle in (r.get("title") or "").lower()
            or needle in (r.get("description") or "").lower()
            or needle in (r.get("location_name") or "").lower()
            or needle in (r.get("brand") or "").lower()
        ]

    return [serialize_item(r, current_user) for r in rows]


@router.get("/{item_id}", response_model=ItemPublicResponse)
async def get_item(
    item_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    admin = get_supabase_admin()
    res = admin.table("items").select("*").eq("id", item_id).maybe_single().execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found.")
    return serialize_item(res.data, current_user)


@router.patch("/{item_id}", response_model=ItemPublicResponse)
async def update_item(
    item_id: str,
    body: ItemUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    admin = get_supabase_admin()
    existing = admin.table("items").select("*").eq("id", item_id).maybe_single().execute().data
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found.")

    if existing["user_id"] != current_user.id and current_user.role not in ("staff", "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to update this item.")

    patch = body.model_dump(exclude_none=True)
    if not patch:
        return serialize_item(existing, current_user)

    updated = admin.table("items").update(patch).eq("id", item_id).execute()
    return serialize_item(updated.data[0], current_user)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_item(
    item_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    admin = get_supabase_admin()
    existing = admin.table("items").select("id, user_id, image_path").eq("id", item_id).maybe_single().execute().data
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found.")

    if existing["user_id"] != current_user.id and current_user.role not in ("staff", "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this item.")

    if existing.get("image_path"):
        try:
            settings = get_settings()
            admin.storage.from_(settings.supabase_storage_bucket).remove([existing["image_path"]])
        except Exception:
            pass

    admin.table("items").delete().eq("id", item_id).execute()
