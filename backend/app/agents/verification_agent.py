from typing import Any, List

from fastapi import HTTPException, status

from app.agents.audit_logger import audited_agent_step
from app.agents.notification_agent import notification_coordinator_agent
from app.db.supabase_client import get_supabase_admin
from app.services.gemini_service import gemini_service


class VerificationChallengeAgent:
    """
    Agent 4: Verification Challenge.
    Generates private ownership questions from hidden found-item attributes
    and evaluates claimant responses without leaking ground truth.
    """

    name = "VerificationChallengeAgent"

    def initiate_claim(
        self,
        *,
        match_id: str,
        claimant_user_id: str,
        handoff_location: str,
        correlation_id: str,
    ) -> dict[str, Any]:
        admin = get_supabase_admin()
        match_res = admin.table("matches").select("*").eq("id", match_id).maybe_single().execute()
        match = match_res.data
        if not match:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found.")

        lost_res = admin.table("items").select("*").eq("id", match["lost_item_id"]).maybe_single().execute()
        found_res = admin.table("items").select("*").eq("id", match["found_item_id"]).maybe_single().execute()
        lost_item = lost_res.data
        found_item = found_res.data

        if not lost_item or not found_item:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Linked items missing.")

        if lost_item["user_id"] != claimant_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the lost-item owner may initiate an ownership verification claim.",
            )

        # Return existing active claim if already open for this match
        existing = (
            admin.table("verification_claims")
            .select("*")
            .eq("match_id", match_id)
            .in_("status", ["awaiting_answers", "under_review", "approved"])
            .maybe_single()
            .execute()
        )
        if existing.data:
            return existing.data

        with audited_agent_step(
            correlation_id=correlation_id,
            agent_name=self.name,
            action="generate_private_questions",
            actor_user_id=claimant_user_id,
            match_id=match_id,
            input_summary={"lost_item_id": lost_item["id"], "found_item_id": found_item["id"]},
        ) as rec:
            private_facts = found_item.get("private_verification_facts") or []
            questions, g_mode = gemini_service.generate_verification_questions(
                found_item=found_item,
                lost_item=lost_item,
                private_facts=private_facts,
            )

            claim_payload = {
                "match_id": match_id,
                "claimant_id": claimant_user_id,
                "finder_id": found_item["user_id"],
                "questions": questions,
                "status": "awaiting_answers",
                "handoff_location": handoff_location,
            }
            inserted = admin.table("verification_claims").insert(claim_payload).execute()
            claim = inserted.data[0]

            admin.table("matches").update({"status": "verifying"}).eq("id", match_id).execute()
            admin.table("items").update({"status": "verifying"}).in_(
                "id", [lost_item["id"], found_item["id"]]
            ).execute()

            rec.claim_id = claim["id"]
            rec.output_summary = {"questions_generated": len(questions), "gemini_mode": g_mode}

        notification_coordinator_agent.notify_user(
            user_id=found_item["user_id"],
            notif_type="verification_requested",
            title=f"Ownership Claim Started: {found_item['title']}",
            message="A claimant has begun answering private ownership verification questions.",
            correlation_id=correlation_id,
            actor_user_id=claimant_user_id,
            match_id=match_id,
            claim_id=claim["id"],
        )
        return claim

    def evaluate_answers(
        self,
        *,
        claim: dict[str, Any],
        answers: List[dict[str, Any]],
        claimant_user_id: str,
        correlation_id: str,
    ) -> tuple[dict[str, Any], bool]:
        admin = get_supabase_admin()
        match_res = admin.table("matches").select("*").eq("id", claim["match_id"]).maybe_single().execute()
        match = match_res.data
        found_res = admin.table("items").select("*").eq("id", match["found_item_id"]).maybe_single().execute()
        found_item = found_res.data

        with audited_agent_step(
            correlation_id=correlation_id,
            agent_name=self.name,
            action="evaluate_ownership_answers",
            actor_user_id=claimant_user_id,
            match_id=claim["match_id"],
            claim_id=claim["id"],
            input_summary={"answers_submitted": len(answers)},
        ) as rec:
            private_facts = found_item.get("private_verification_facts") or []
            eval_dict, overall_score, approved, g_mode = gemini_service.evaluate_claim_answers(
                found_item=found_item,
                private_facts=private_facts,
                questions=claim.get("questions") or [],
                answers=answers,
            )

            new_status = "approved" if approved else "rejected"
            updated_res = (
                admin.table("verification_claims")
                .update(
                    {
                        "answers": answers,
                        "evaluation": eval_dict,
                        "verification_score": overall_score,
                        "status": new_status,
                    }
                )
                .eq("id", claim["id"])
                .execute()
            )
            updated_claim = updated_res.data[0]
            rec.output_summary = {
                "overall_score": overall_score,
                "approved": approved,
                "gemini_mode": g_mode,
            }
            return updated_claim, approved


verification_challenge_agent = VerificationChallengeAgent()
