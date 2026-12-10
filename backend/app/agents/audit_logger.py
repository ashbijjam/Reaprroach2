import logging
import time
from contextlib import contextmanager
from typing import Any, Generator, Optional

from app.db.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)


class AuditStepRecorder:
    """Mutable record updated inside an audited agent step."""

    def __init__(self) -> None:
        self.output_summary: dict[str, Any] = {}
        self.match_id: Optional[str] = None
        self.claim_id: Optional[str] = None
        self.item_id: Optional[str] = None


def write_audit_log(
    *,
    correlation_id: str,
    agent_name: str,
    action: str,
    status: str,
    actor_user_id: Optional[str] = None,
    item_id: Optional[str] = None,
    match_id: Optional[str] = None,
    claim_id: Optional[str] = None,
    input_summary: Optional[dict[str, Any]] = None,
    output_summary: Optional[dict[str, Any]] = None,
    duration_ms: Optional[int] = None,
) -> Optional[dict[str, Any]]:
    """Persist an immutable audit log entry in `agent_audit_logs`."""
    try:
        admin = get_supabase_admin()
        payload = {
            "correlation_id": correlation_id,
            "actor_user_id": actor_user_id,
            "item_id": item_id,
            "match_id": match_id,
            "claim_id": claim_id,
            "agent_name": agent_name,
            "action": action,
            "input_summary": input_summary or {},
            "output_summary": output_summary or {},
            "status": status,
            "duration_ms": duration_ms,
        }
        res = admin.table("agent_audit_logs").insert(payload).execute()
        return res.data[0] if res.data else payload
    except Exception as exc:
        logger.warning("Failed to write agent audit log (%s/%s): %s", agent_name, action, exc)
        return None


@contextmanager
def audited_agent_step(
    *,
    correlation_id: str,
    agent_name: str,
    action: str,
    actor_user_id: Optional[str] = None,
    item_id: Optional[str] = None,
    match_id: Optional[str] = None,
    claim_id: Optional[str] = None,
    input_summary: Optional[dict[str, Any]] = None,
    step_collector: Optional[list[dict[str, Any]]] = None,
) -> Generator[AuditStepRecorder, None, None]:
    """Context manager that measures execution time and records completion/failure in `agent_audit_logs`."""
    recorder = AuditStepRecorder()
    recorder.item_id = item_id
    recorder.match_id = match_id
    recorder.claim_id = claim_id
    start = time.perf_counter()

    try:
        yield recorder
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        entry = write_audit_log(
            correlation_id=correlation_id,
            agent_name=agent_name,
            action=action,
            status="completed",
            actor_user_id=actor_user_id,
            item_id=recorder.item_id,
            match_id=recorder.match_id,
            claim_id=recorder.claim_id,
            input_summary=input_summary,
            output_summary=recorder.output_summary,
            duration_ms=elapsed_ms,
        )
        if step_collector is not None:
            step_collector.append(
                {
                    "agent_name": agent_name,
                    "action": action,
                    "status": "completed",
                    "duration_ms": elapsed_ms,
                    "output_summary": recorder.output_summary,
                    "audit_id": entry.get("id") if entry else None,
                }
            )
    except Exception as exc:
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        write_audit_log(
            correlation_id=correlation_id,
            agent_name=agent_name,
            action=action,
            status="failed",
            actor_user_id=actor_user_id,
            item_id=recorder.item_id,
            match_id=recorder.match_id,
            claim_id=recorder.claim_id,
            input_summary=input_summary,
            output_summary={"error": str(exc)},
            duration_ms=elapsed_ms,
        )
        if step_collector is not None:
            step_collector.append(
                {
                    "agent_name": agent_name,
                    "action": action,
                    "status": "failed",
                    "duration_ms": elapsed_ms,
                    "output_summary": {"error": str(exc)},
                }
            )
        raise
