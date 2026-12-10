import math
import re
from datetime import datetime, timezone
from typing import Optional


def _parse_dt(value: object) -> Optional[datetime]:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if isinstance(value, str) and value:
        normalized = value.replace("Z", "+00:00")
        try:
            dt = datetime.fromisoformat(normalized)
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except ValueError:
            return None
    return None


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in meters between two WGS84 coordinates."""
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def compute_spatiotemporal_score(lost_item: dict, found_item: dict) -> tuple[float, dict]:
    """
    Score spatial and temporal plausibility between a lost item and a found item.

    Returns (score in [0.0, 1.0], details dict).
    """
    # 1. Temporal alignment
    lost_dt = _parse_dt(lost_item.get("event_timestamp"))
    found_dt = _parse_dt(found_item.get("event_timestamp"))
    time_score = 0.60
    hours_delta: Optional[float] = None

    if lost_dt and found_dt:
        hours_delta = (found_dt - lost_dt).total_seconds() / 3600.0
        if -4.0 <= hours_delta <= 24.0:
            # Found shortly after loss (or minor reporting clock skew up to 4h)
            time_score = 1.0
        elif 24.0 < hours_delta <= 72.0:
            time_score = 0.85
        elif 72.0 < hours_delta <= 168.0:
            time_score = 0.65
        elif hours_delta > 168.0:
            time_score = max(0.25, 0.65 - (hours_delta - 168.0) / 720.0)
        elif -24.0 <= hours_delta < -4.0:
            time_score = 0.45
        else:
            # Found well before the reported lost time -> unlikely match
            time_score = 0.15

    # 2. Spatial alignment
    space_score = 0.45
    distance_m: Optional[float] = None
    lat1, lon1 = lost_item.get("latitude"), lost_item.get("longitude")
    lat2, lon2 = found_item.get("latitude"), found_item.get("longitude")

    if all(v is not None for v in (lat1, lon1, lat2, lon2)):
        distance_m = round(haversine_meters(float(lat1), float(lon1), float(lat2), float(lon2)), 1)
        if distance_m <= 150:
            space_score = 1.0
        elif distance_m <= 500:
            space_score = 0.88
        elif distance_m <= 1500:
            space_score = 0.70
        elif distance_m <= 5000:
            space_score = 0.45
        else:
            space_score = 0.20
    else:
        loc_a = f"{lost_item.get('building', '')} {lost_item.get('location_name', '')}".lower()
        loc_b = f"{found_item.get('building', '')} {found_item.get('location_name', '')}".lower()
        toks_a = set(re.findall(r"[a-z0-9]{3,}", loc_a))
        toks_b = set(re.findall(r"[a-z0-9]{3,}", loc_b))
        if toks_a and toks_b:
            jaccard = len(toks_a & toks_b) / len(toks_a | toks_b)
            space_score = round(min(1.0, 0.35 + jaccard * 0.85), 3)

    combined = round(0.55 * space_score + 0.45 * time_score, 4)
    return combined, {
        "spatial_score": round(space_score, 3),
        "temporal_score": round(time_score, 3),
        "hours_after_loss": round(hours_delta, 2) if hours_delta is not None else None,
        "distance_meters": distance_m,
    }
