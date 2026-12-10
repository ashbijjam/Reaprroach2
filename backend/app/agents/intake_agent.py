from typing import Any, Optional

from app.agents.audit_logger import audited_agent_step
from app.db.supabase_client import download_private_image, get_supabase_admin
from app.services.clip_service import clip_service
from app.services.gemini_service import gemini_service


class IntakeVisionAgent:
    """
    Agent 1: Intake & Visual Intelligence.
    Downloads private item photo, runs Gemini structured vision extraction,
    generates 512-d clip-ViT-B-32 embedding, and updates the item record.
    """

    name = "IntakeVisionAgent"

    def run(
        self,
        *,
        item: dict[str, Any],
        correlation_id: str,
        actor_user_id: str,
        step_collector: Optional[list[dict[str, Any]]] = None,
    ) -> dict[str, Any]:
        with audited_agent_step(
            correlation_id=correlation_id,
            agent_name=self.name,
            action="analyze_and_embed_item",
            actor_user_id=actor_user_id,
            item_id=item["id"],
            input_summary={
                "report_type": item.get("report_type"),
                "has_image": bool(item.get("image_path")),
                "category": item.get("category"),
            },
            step_collector=step_collector,
        ) as rec:
            image_bytes: Optional[bytes] = None
            if item.get("image_path"):
                image_bytes = download_private_image(item["image_path"])

            analysis, extracted_facts, gemini_mode = gemini_service.analyze_item(
                report_type=item["report_type"],
                title=item["title"],
                description=item["description"],
                category=item.get("category", "Other"),
                brand=item.get("brand"),
                color=item.get("color"),
                distinguishing_features=item.get("distinguishing_features") or [],
                image_bytes=image_bytes,
                image_path=item.get("image_path"),
            )

            # Merge user-supplied private facts with Gemini-extracted verification facts
            user_facts = item.get("private_verification_facts") or []
            merged_facts = list(dict.fromkeys([*user_facts, *extracted_facts]))[:6]

            text_summary = (
                f"{item['title']}. Category: {analysis.get('category', item.get('category'))}. "
                f"Brand: {item.get('brand') or analysis.get('brand') or ''}. "
                f"Color: {item.get('color') or analysis.get('primary_color') or ''}. "
                f"{item['description']}"
            )

            embedding_vec, clip_mode = clip_service.embed_item(
                image_bytes=image_bytes,
                text_summary=text_summary,
            )

            # Format vector as pgvector string literal "[0.1,0.2,...]"
            vec_literal = "[" + ",".join(f"{x:.6f}" for x in embedding_vec) + "]"

            update_payload: dict[str, Any] = {
                "ai_analysis": analysis,
                "private_verification_facts": merged_facts,
                "clip_embedding": vec_literal,
            }
            if not item.get("brand") and analysis.get("brand"):
                update_payload["brand"] = analysis["brand"]
            if not item.get("color") and analysis.get("primary_color"):
                update_payload["color"] = analysis["primary_color"]
            if item.get("category") in (None, "", "Other") and analysis.get("category"):
                update_payload["category"] = analysis["category"]

            admin = get_supabase_admin()
            res = admin.table("items").update(update_payload).eq("id", item["id"]).execute()
            updated_item = res.data[0] if res.data else {**item, **update_payload}

            rec.output_summary = {
                "gemini_mode": gemini_mode,
                "clip_mode": clip_mode,
                "embedding_dim": len(embedding_vec),
                "extracted_category": updated_item.get("category"),
                "private_facts_count": len(merged_facts),
            }
            return updated_item


intake_vision_agent = IntakeVisionAgent()
