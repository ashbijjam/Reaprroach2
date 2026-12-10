from fastapi import APIRouter

from app.core.config import get_settings
from app.services.clip_service import clip_service

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
async def health_check():
    settings = get_settings()
    return {
        "status": "ok",
        "service": "the-lost-and-found-detective",
        "supabase_configured": settings.supabase_configured,
        "gemini_configured": settings.gemini_configured,
        "gemini_model": settings.gemini_model,
        "clip_model": settings.clip_model_name,
        "clip_loaded": clip_service.is_loaded,
        "clip_load_error": clip_service.load_error,
    }
