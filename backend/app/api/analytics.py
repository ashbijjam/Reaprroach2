from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.supabase_client import get_supabase_admin

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/overview")
async def analytics_overview(current_user: AuthenticatedUser = Depends(get_current_user)):
    admin = get_supabase_admin()

    items = admin.table("items").select("id, report_type, status, category, created_at").execute().data or []
    matches = admin.table("matches").select("id, confidence_tier, composite_score, status, created_at").execute().data or []
    audits = admin.table("agent_audit_logs").select("agent_name, duration_ms, status, created_at").limit(200).execute().data or []

    lost_count = sum(1 for i in items if i["report_type"] == "lost")
    found_count = sum(1 for i in items if i["report_type"] == "found")
    recovered_count = sum(1 for i in items if i["status"] == "recovered")
    active_matches = sum(1 for m in matches if m["status"] in ("candidate", "notified", "verifying", "verified"))
    recovery_rate = round((recovered_count / len(items)) * 100, 1) if items else 0.0

    # Category breakdown
    cat_counter: dict[str, dict[str, int]] = defaultdict(lambda: {"lost": 0, "found": 0, "recovered": 0})
    for i in items:
        cat = i.get("category") or "Other"
        cat_counter[cat][i["report_type"]] += 1
        if i["status"] == "recovered":
            cat_counter[cat]["recovered"] += 1

    category_breakdown = [
        {"category": cat, "lost": counts["lost"], "found": counts["found"], "recovered": counts["recovered"]}
        for cat, counts in sorted(cat_counter.items(), key=lambda kv: kv[1]["lost"] + kv[1]["found"], reverse=True)
    ]

    # 7-day trend
    today = datetime.now(timezone.utc).date()
    daily: dict[str, dict[str, int]] = {}
    for offset in range(6, -1, -1):
        d = (today - timedelta(days=offset)).isoformat()
        daily[d] = {"date": d[5:], "lost": 0, "found": 0, "matches": 0}

    for i in items:
        day_key = str(i["created_at"])[:10]
        if day_key in daily:
            daily[day_key][i["report_type"]] += 1
    for m in matches:
        day_key = str(m["created_at"])[:10]
        if day_key in daily:
            daily[day_key]["matches"] += 1

    # Agent stats
    agent_runs = Counter(a["agent_name"] for a in audits)
    agent_durations: dict[str, list[int]] = defaultdict(list)
    for a in audits:
        if a.get("duration_ms") is not None:
            agent_durations[a["agent_name"]].append(int(a["duration_ms"]))

    agent_metrics = [
        {
            "agent": name,
            "runs": count,
            "avg_ms": round(sum(agent_durations[name]) / len(agent_durations[name]))
            if agent_durations[name]
            else 0,
        }
        for name, count in agent_runs.items()
    ]

    return {
        "kpis": {
            "total_items": len(items),
            "lost_items": lost_count,
            "found_items": found_count,
            "active_matches": active_matches,
            "recovered_items": recovered_count,
            "recovery_rate_pct": recovery_rate,
        },
        "category_breakdown": category_breakdown,
        "daily_trends": list(daily.values()),
        "agent_metrics": agent_metrics,
        "viewer_id": current_user.id,
    }
