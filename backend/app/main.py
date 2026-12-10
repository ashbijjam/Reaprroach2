from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import analytics, audit, claims, health, items, matches, notifications
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title="The Lost & Found Detective API",
    description=(
        "AI-powered Lost & Found orchestration backend using Supabase Auth, PostgreSQL + pgvector, "
        "CLIP ViT-B-32 embeddings, Gemini multimodal analysis, and an auditable multi-agent workflow."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(items.router)
app.include_router(matches.router)
app.include_router(claims.router)
app.include_router(notifications.router)
app.include_router(analytics.router)
app.include_router(audit.router)
