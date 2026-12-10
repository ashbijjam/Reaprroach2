import uuid
from typing import Any

from app.agents.intake_agent import intake_vision_agent
from app.agents.matching_agent import matching_detective_agent
from app.agents.notification_agent import notification_coordinator_agent


def run_intake_and_match_pipeline(
    *,
    item: dict[str, Any],
    actor_user_id: str,
) -> tuple[dict[str, Any], list[dict[str, Any]], str, list[dict[str, Any]]]:
    """
    Execute the auditable 3-agent intake pipeline:
    1. IntakeVisionAgent (Gemini Vision + 512-d CLIP ViT-B-32 embedding)
    2. MatchingDetectiveAgent (pgvector similarity + spatiotemporal + semantic reasoning)
    3. NotificationCoordinatorAgent (alert owners on high/medium matches)
    """
    correlation_id = str(uuid.uuid4())
    steps: list[dict[str, Any]] = []

    enriched_item = intake_vision_agent.run(
        item=item,
        correlation_id=correlation_id,
        actor_user_id=actor_user_id,
        step_collector=steps,
    )

    matches = matching_detective_agent.run(
        source_item=enriched_item,
        correlation_id=correlation_id,
        actor_user_id=actor_user_id,
        step_collector=steps,
    )

    notification_coordinator_agent.notify_matches(
        matches=matches,
        correlation_id=correlation_id,
        actor_user_id=actor_user_id,
        step_collector=steps,
    )

    return enriched_item, matches, correlation_id, steps
