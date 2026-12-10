from datetime import datetime, timedelta, timezone

import jwt
import pytest
from fastapi import HTTPException

from app.api.items import serialize_item
from app.core.auth import AuthenticatedUser, decode_supabase_jwt
from app.core.config import Settings
from app.services.spatiotemporal import compute_spatiotemporal_score


def test_spatiotemporal_nearby_and_timely_scores_high():
    t0 = datetime(2026, 12, 10, 10, 0, tzinfo=timezone.utc)
    lost = {
        "building": "Central Library",
        "location_name": "Central Library 3rd Floor",
        "latitude": 37.4275,
        "longitude": -122.1697,
        "event_timestamp": t0.isoformat(),
    }
    found = {
        "building": "Central Library",
        "location_name": "Central Library Desk",
        "latitude": 37.4276,
        "longitude": -122.1698,
        "event_timestamp": (t0 + timedelta(hours=2)).isoformat(),
    }
    score, details = compute_spatiotemporal_score(lost, found)
    assert score >= 0.95
    assert details["distance_meters"] < 30


def test_spatiotemporal_far_and_implausible_scores_low():
    t0 = datetime(2026, 12, 10, 10, 0, tzinfo=timezone.utc)
    lost = {
        "location_name": "Engineering Quad",
        "latitude": 37.428,
        "longitude": -122.174,
        "event_timestamp": t0.isoformat(),
    }
    found = {
        "location_name": "Downtown Transit Center",
        "latitude": 37.490,
        "longitude": -122.250,
        "event_timestamp": (t0 - timedelta(days=3)).isoformat(),
    }
    score, _ = compute_spatiotemporal_score(lost, found)
    assert score < 0.25


def test_jwt_verification_hs256_valid_and_expired():
    secret = "super-secret-test-key-at-least-32-bytes"
    settings = Settings(supabase_jwt_secret=secret, supabase_url="", supabase_service_role_key="")

    valid_token = jwt.encode(
        {
            "sub": "user-123",
            "email": "detective@campus.edu",
            "aud": "authenticated",
            "exp": datetime.now(timezone.utc) + timedelta(minutes=10),
        },
        secret,
        algorithm="HS256",
    )
    payload = decode_supabase_jwt(valid_token, settings)
    assert payload["sub"] == "user-123"

    expired_token = jwt.encode(
        {
            "sub": "user-123",
            "aud": "authenticated",
            "exp": datetime.now(timezone.utc) - timedelta(minutes=5),
        },
        secret,
        algorithm="HS256",
    )
    with pytest.raises(HTTPException) as exc:
        decode_supabase_jwt(expired_token, settings)
    assert exc.value.status_code == 401


def test_serialize_item_protects_private_verification_facts():
    now = datetime.now(timezone.utc).isoformat()
    row = {
        "id": "item-1",
        "user_id": "owner-1",
        "report_type": "found",
        "title": "Black Wallet",
        "description": "Found near cafe",
        "category": "Wallets & Bags",
        "location_name": "Student Union",
        "event_timestamp": now,
        "status": "open",
        "private_verification_facts": ["Student ID ends in 4412", "Red transit pass inside"],
        "created_at": now,
        "updated_at": now,
    }
    other_user = AuthenticatedUser(id="other-2", email="other@campus.edu", role="user")
    owner_user = AuthenticatedUser(id="owner-1", email="owner@campus.edu", role="user")

    public_proj = serialize_item(row, other_user)
    owner_proj = serialize_item(row, owner_user)

    assert public_proj.private_verification_facts is None
    assert owner_proj.private_verification_facts == ["Student ID ends in 4412", "Red transit pass inside"]
