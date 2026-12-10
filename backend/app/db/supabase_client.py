from functools import lru_cache
from typing import Optional

from fastapi import HTTPException, status
from supabase import Client, create_client

from app.core.config import get_settings


@lru_cache
def _create_admin_client(url: str, service_role_key: str) -> Client:
    return create_client(url, service_role_key)


def get_supabase_admin() -> Client:
    """Return the server-side Supabase client initialized with the service-role key."""
    settings = get_settings()
    if not settings.supabase_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.",
        )
    return _create_admin_client(settings.supabase_url, settings.supabase_service_role_key)


def create_signed_image_url(image_path: Optional[str], expires_in: int = 1800) -> Optional[str]:
    """Generate a short-lived signed URL for an object in the private item-images bucket."""
    if not image_path:
        return None
    settings = get_settings()
    if not settings.supabase_configured:
        return None
    try:
        admin = get_supabase_admin()
        res = admin.storage.from_(settings.supabase_storage_bucket).create_signed_url(
            image_path, expires_in
        )
        if isinstance(res, dict):
            return res.get("signedURL") or res.get("signedUrl")
        return getattr(res, "signed_url", None)
    except Exception:
        return None


def download_private_image(image_path: str) -> Optional[bytes]:
    """Download image bytes from the private Supabase Storage bucket on the server."""
    if not image_path:
        return None
    settings = get_settings()
    if not settings.supabase_configured:
        return None
    try:
        admin = get_supabase_admin()
        data = admin.storage.from_(settings.supabase_storage_bucket).download(image_path)
        return data if isinstance(data, (bytes, bytearray)) else None
    except Exception:
        return None
