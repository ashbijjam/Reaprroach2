import secrets
import string
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import HTTPException, status

from app.agents.audit_logger import audited_agent_step
from app.agents.notification_agent import notification_coordinator_agent
from app.db.supabase_client import get_supabase_admin


class RecoveryHandoffAgent:
    """
    Agent 5: Recovery & Custody Handoff.
    Issues a one-time 6-character handoff code on verification approval,
    coordinates safe campus desk pickup, and closes the recovery loop.
    """

    name = "RecoveryHandoffAgent"

    @staticmethod
    def _generate_handoff_code() -> str:
        alphabet = string.ascii_uppercase + string.digits
        return "".join(secrets.choice(alphabet) for _ in range(6))

    def schedule_handoff(
        self,
        *,
        claim: dict[str, Any],
        actor_user_id: str,
        correlation_id: str,
    ) -> dict[str, Any]:
        admin = get_supabase_admin()
        with audited_agent_step(
            correlation_id=correlation_id,
            agent_name=self.name,
            action="issue_handoff_code",
            actor_user_id=actor_user_id,
            match_id=claim["match_id"],
            claim_id=claim["id"],
            input_summary={"handoff_location": claim.get("handoff_location")},
        ) as rec:
            code = self._generate_handoff_code()
            scheduled_at = (datetime.now(timezone.utc) + timedelta(hours=24)).isoformat()
            location = claim.get("handoff_location") or "Campus Security & Lost-and-Found Desk"

            updated = (
                admin.table("verification_claims")
                .update(
                    {
                        "handoff_code": code,
                        "handoff_location": location,
                        "handoff_scheduled_at": scheduled_at,
                    }
                )
                .eq("id", claim["id"])
                .execute()
            )
            updated_claim = updated.data[0]

            match_res = admin.table("matches").select("*").eq("id", claim["match_id"]).maybe_single().execute()
            match = match_res.data
            if match:
                admin.table("matches").update({"status": "verified"}).eq("id", match["id"]).execute()
                admin.table("items").update({"status": "claim_approved"}).in_(
                    "id", [match["lost_item_id"], match["found_item_id"]]
                ).execute()

            rec.output_summary = {"handoff_location": location, "code_issued": True}

        notification_coordinator_agent.notify_user(
            user_id=claim["claimant_id"],
            notif_type="claim_approved",
            title="Ownership Verified — Handoff Code Ready",
            message=(
                f"Your ownership claim was approved! Present code {code} at {location} to complete recovery."
            ),
            correlation_id=correlation_id,
            actor_user_id=actor_user_id,
            match_id=claim["match_id"],
            claim_id=claim["id"],
        )
        if claim["finder_id"] != claim["claimant_id"]:
            notification_coordinator_agent.notify_user(
                user_id=claim["finder_id"],
                notif_type="recovery_scheduled",
                title="Verified Owner Ready for Item Handoff",
                message=(
                    f"Ownership was verified. Ask the claimant for handoff code {code} before releasing the item."
                ),
                correlation_id=correlation_id,
                actor_user_id=actor_user_id,
                match_id=claim["match_id"],
                claim_id=claim["id"],
            )
        return updated_claim

    def confirm_handoff(
        self,
        *,
        claim: dict[str, Any],
        submitted_code: str,
        actor_user_id: str,
        correlation_id: str,
    ) -> dict[str, Any]:
        if claim.get("status") != "approved":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Claim must be in approved status before confirming handoff.",
            )
        expected = (claim.get("handoff_code") or "").strip().upper()
        if not expected or submitted_code.strip().upper() != expected:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid handoff verification code.",
            )

        admin = get_supabase_admin()
        with audited_agent_step(
            correlation_id=correlation_id,
            agent_name=self.name,
            action="complete_recovery_handoff",
            actor_user_id=actor_user_id,
            match_id=claim["match_id"],
            claim_id=claim["id"],
            input_summary={"verified_code": True},
        ) as rec:
            now_iso = datetime.now(timezone.utc).isoformat()
            updated = (
                admin.table("verification_claims")
                .update({"status": "completed", "recovered_at": now_iso})
                .eq("id", claim["id"])
                .execute()
            )
            updated_claim = updated.data[0]

            match_res = admin.table("matches").select("*").eq("id", claim["match_id"]).maybe_single().execute()
            match = match_res.data
            if match:
                admin.table("matches").update({"status": "recovered"}).eq("id", match["id"]).execute()
                admin.table("items").update({"status": "recovered"}).in_(
                    "id", [match["lost_item_id"], match["found_item_id"]]
                ).execute()

            rec.output_summary = {"status": "recovered", "recovered_at": now_iso}

        notification_coordinator_agent.notify_user(
            user_id=claim["claimant_id"],
            notif_type="recovery_completed",
            title="Item Recovery Completed",
            message="Case closed: item handoff has been confirmed and logged in the audit trail.",
            correlation_id=correlation_id,
            actor_user_id=actor_user_id,
            match_id=claim["match_id"],
            claim_id=claim["id"],
        )
        return updated_claim


recovery_handoff_agent = RecoveryHandoffAgent()
