from typing import Any, List, Optional

from app.agents.audit_logger import audited_agent_step
from app.db.supabase_client import get_supabase_admin


class NotificationCoordinatorAgent:
    """
    Agent 3: Notification Coordinator.
    Dispatches structured notifications for match alerts, verification requests,
    claim approvals, and recovery confirmations.
    """

    name = "NotificationCoordinatorAgent"

    def notify_matches(
        self,
        *,
        matches: List[dict[str, Any]],
        correlation_id: str,
        actor_user_id: str,
        step_collector: Optional[list[dict[str, Any]]] = None,
    ) -> int:
        actionable = [m for m in matches if m.get("confidence_tier") in ("high", "medium")]
        if not actionable:
            return 0

        with audited_agent_step(
            correlation_id=correlation_id,
            agent_name=self.name,
            action="dispatch_match_notifications",
            actor_user_id=actor_user_id,
            input_summary={"actionable_matches": len(actionable)},
            step_collector=step_collector,
        ) as rec:
            admin = get_supabase_admin()
            sent_count = 0

            for match in actionable[:5]:
                items_res = (
                    admin.table("items")
                    .select("id, user_id, title, report_type")
                    .in_("id", [match["lost_item_id"], match["found_item_id"]])
                    .execute()
                )
                by_id = {row["id"]: row for row in (items_res.data or [])}
                lost = by_id.get(match["lost_item_id"])
                found = by_id.get(match["found_item_id"])
                if not lost or not found:
                    continue

                score_pct = int(round(match["composite_score"] * 100))
                notifications = [
                    {
                        "user_id": lost["user_id"],
                        "match_id": match["id"],
                        "type": "match_found",
                        "title": f"{match['confidence_tier'].title()} Match ({score_pct}%): {found['title']}",
                        "message": (
                            f"Our Detective AI matched your lost report '{lost['title']}' with a found item. "
                            "Review the comparison and start private ownership verification."
                        ),
                    }
                ]
                if found["user_id"] != lost["user_id"]:
                    notifications.append(
                        {
                            "user_id": found["user_id"],
                            "match_id": match["id"],
                            "type": "match_found",
                            "title": f"Potential Owner Identified ({score_pct}%): {found['title']}",
                            "message": (
                                f"A lost-item report ('{lost['title']}') strongly matches your found submission. "
                                "Awaiting claimant ownership verification."
                            ),
                        }
                    )

                admin.table("notifications").insert(notifications).execute()
                sent_count += len(notifications)

            rec.output_summary = {"notifications_dispatched": sent_count}
            return sent_count

    def notify_user(
        self,
        *,
        user_id: str,
        notif_type: str,
        title: str,
        message: str,
        correlation_id: str,
        actor_user_id: str,
        match_id: Optional[str] = None,
        claim_id: Optional[str] = None,
    ) -> None:
        with audited_agent_step(
            correlation_id=correlation_id,
            agent_name=self.name,
            action=f"notify_{notif_type}",
            actor_user_id=actor_user_id,
            match_id=match_id,
            claim_id=claim_id,
            input_summary={"recipient_user_id": user_id, "type": notif_type},
        ) as rec:
            admin = get_supabase_admin()
            admin.table("notifications").insert(
                {
                    "user_id": user_id,
                    "match_id": match_id,
                    "claim_id": claim_id,
                    "type": notif_type,
                    "title": title,
                    "message": message,
                }
            ).execute()
            rec.output_summary = {"sent": True}


notification_coordinator_agent = NotificationCoordinatorAgent()
