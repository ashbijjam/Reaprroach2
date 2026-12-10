from typing import Any, List, Optional

from app.agents.audit_logger import audited_agent_step
from app.db.supabase_client import get_supabase_admin
from app.services.gemini_service import gemini_service
from app.services.spatiotemporal import compute_spatiotemporal_score


class MatchingDetectiveAgent:
    """
    Agent 2: Matching Detective.
    Queries pgvector CLIP similarity against opposite-type items, evaluates
    spatiotemporal plausibility and Gemini semantic alignment, and persists
    scored matches with confidence tiers.
    """

    name = "MatchingDetectiveAgent"
    MIN_COMPOSITE_THRESHOLD = 0.42

    @staticmethod
    def _confidence_tier(score: float) -> str:
        if score >= 0.78:
            return "high"
        if score >= 0.58:
            return "medium"
        return "low"

    def run(
        self,
        *,
        source_item: dict[str, Any],
        correlation_id: str,
        actor_user_id: str,
        step_collector: Optional[list[dict[str, Any]]] = None,
    ) -> List[dict[str, Any]]:
        with audited_agent_step(
            correlation_id=correlation_id,
            agent_name=self.name,
            action="vector_and_spatiotemporal_match",
            actor_user_id=actor_user_id,
            item_id=source_item["id"],
            input_summary={
                "source_type": source_item.get("report_type"),
                "has_embedding": bool(source_item.get("clip_embedding")),
            },
            step_collector=step_collector,
        ) as rec:
            admin = get_supabase_admin()
            target_type = "found" if source_item["report_type"] == "lost" else "lost"

            candidates: list[dict[str, Any]] = []
            clip_vec = source_item.get("clip_embedding")

            if clip_vec:
                rpc_res = admin.rpc(
                    "match_items_by_clip",
                    {
                        "query_embedding": clip_vec,
                        "target_report_type": target_type,
                        "match_limit": 12,
                        "min_similarity": 0.10,
                    },
                ).execute()
                candidates = rpc_res.data or []
            else:
                # Fallback query if embedding is absent
                fallback_res = (
                    admin.table("items")
                    .select("*")
                    .eq("report_type", target_type)
                    .in_("status", ["open", "matched"])
                    .limit(12)
                    .execute()
                )
                candidates = [{**row, "similarity": 0.35} for row in (fallback_res.data or [])]

            persisted_matches: list[dict[str, Any]] = []
            gemini_modes_used: set[str] = set()

            for cand in candidates:
                if cand["id"] == source_item["id"]:
                    continue

                if source_item["report_type"] == "lost":
                    lost_item, found_item = source_item, cand
                else:
                    lost_item, found_item = cand, source_item

                visual_score = max(0.0, min(1.0, float(cand.get("similarity") or 0.0)))
                st_score, st_details = compute_spatiotemporal_score(lost_item, found_item)
                semantic_score, explanation, signals, g_mode = gemini_service.evaluate_match(
                    lost_item=lost_item,
                    found_item=found_item,
                    visual_score=visual_score,
                    spatiotemporal_score=st_score,
                )
                gemini_modes_used.add(g_mode)

                composite = round(
                    0.45 * visual_score + 0.35 * semantic_score + 0.20 * st_score,
                    4,
                )

                if composite < self.MIN_COMPOSITE_THRESHOLD:
                    continue

                tier = self._confidence_tier(composite)
                match_payload = {
                    "lost_item_id": lost_item["id"],
                    "found_item_id": found_item["id"],
                    "visual_score": round(visual_score, 4),
                    "semantic_score": round(semantic_score, 4),
                    "spatiotemporal_score": round(st_score, 4),
                    "composite_score": composite,
                    "confidence_tier": tier,
                    "explanation": explanation,
                    "matching_signals": {
                        **signals,
                        "spatiotemporal": st_details,
                    },
                    "status": "notified" if tier in ("high", "medium") else "candidate",
                }

                upserted = (
                    admin.table("matches")
                    .upsert(match_payload, on_conflict="lost_item_id,found_item_id")
                    .execute()
                )
                if upserted.data:
                    persisted_matches.append(upserted.data[0])

            # Promote item status to 'matched' if high/medium match was found
            if any(m["confidence_tier"] in ("high", "medium") for m in persisted_matches):
                admin.table("items").update({"status": "matched"}).eq("id", source_item["id"]).eq(
                    "status", "open"
                ).execute()
                for m in persisted_matches:
                    if m["confidence_tier"] in ("high", "medium"):
                        other_id = (
                            m["found_item_id"]
                            if source_item["report_type"] == "lost"
                            else m["lost_item_id"]
                        )
                        admin.table("items").update({"status": "matched"}).eq("id", other_id).eq(
                            "status", "open"
                        ).execute()

            persisted_matches.sort(key=lambda m: m["composite_score"], reverse=True)
            rec.output_summary = {
                "candidates_evaluated": len(candidates),
                "matches_persisted": len(persisted_matches),
                "top_score": persisted_matches[0]["composite_score"] if persisted_matches else 0.0,
                "gemini_modes": sorted(gemini_modes_used),
            }
            return persisted_matches


matching_detective_agent = MatchingDetectiveAgent()
