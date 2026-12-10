from dataclasses import dataclass
from typing import Optional

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from app.core.config import Settings, get_settings
from app.db.supabase_client import get_supabase_admin

bearer_scheme = HTTPBearer(auto_error=False)
_jwk_clients: dict[str, PyJWKClient] = {}


@dataclass(frozen=True)
class AuthenticatedUser:
    """Verified Supabase user derived exclusively from a validated JWT."""

    id: str
    email: Optional[str]
    role: str = "user"
    app_role: str = "authenticated"


def _get_jwk_client(supabase_url: str) -> PyJWKClient:
    jwks_url = f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
    if jwks_url not in _jwk_clients:
        _jwk_clients[jwks_url] = PyJWKClient(jwks_url, cache_keys=True)
    return _jwk_clients[jwks_url]


def decode_supabase_jwt(token: str, settings: Settings) -> dict:
    """Verify and decode a Supabase access JWT using HS256 secret or JWKS."""
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Malformed authorization token: {exc}",
        ) from exc

    alg = header.get("alg", "HS256")

    try:
        if alg.startswith("HS"):
            if settings.supabase_jwt_secret:
                return jwt.decode(
                    token,
                    settings.supabase_jwt_secret,
                    algorithms=[alg],
                    audience="authenticated",
                )
        elif settings.supabase_url:
            jwk_client = _get_jwk_client(settings.supabase_url)
            signing_key = jwk_client.get_signing_key_from_jwt(token)
            return jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience="authenticated",
            )
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please sign in again.",
        ) from exc
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid authentication token: {exc}",
        ) from exc

    # Fallback: validate token directly against Supabase Auth server when HS256 secret is omitted
    if settings.supabase_configured:
        try:
            admin = get_supabase_admin()
            user_resp = admin.auth.get_user(token)
            if user_resp and user_resp.user:
                return {
                    "sub": user_resp.user.id,
                    "email": user_resp.user.email,
                    "role": user_resp.user.role or "authenticated",
                }
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token rejected by Supabase Auth.",
            ) from exc

    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Supabase JWT verification is not configured on the server.",
    )


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
) -> AuthenticatedUser:
    """FastAPI dependency enforcing verified Supabase authentication."""
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Bearer authorization token.",
        )

    payload = decode_supabase_jwt(credentials.credentials, settings)
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token missing subject claim.",
        )

    profile_role = "user"
    if settings.supabase_configured:
        try:
            admin = get_supabase_admin()
            prof = (
                admin.table("profiles")
                .select("role")
                .eq("id", user_id)
                .maybe_single()
                .execute()
            )
            if prof.data and prof.data.get("role"):
                profile_role = prof.data["role"]
        except Exception:
            profile_role = "user"

    return AuthenticatedUser(
        id=str(user_id),
        email=payload.get("email"),
        role=profile_role,
        app_role=str(payload.get("role", "authenticated")),
    )
