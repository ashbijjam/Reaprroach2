import json
import logging
import re
from typing import Any, List, Optional

from pydantic import BaseModel, Field

from app.core.config import get_settings

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Structured Pydantic Output Contracts for Gemini
# ---------------------------------------------------------------------------
class GeminiItemAnalysis(BaseModel):
    category: str = Field(description="Normalized item category")
    brand: Optional[str] = Field(default=None)
    primary_color: Optional[str] = Field(default=None)
    condition: str = Field(default="Good")
    visible_identifiers: List[str] = Field(default_factory=list)
    distinguishing_features: List[str] = Field(default_factory=list)
    private_verification_facts: List[str] = Field(
        default_factory=list,
        description="3 specific hidden or non-obvious facts useful to verify true ownership",
    )
    summary: str = Field(default="")


class GeminiMatchEvaluation(BaseModel):
    semantic_score: float = Field(ge=0.0, le=1.0)
    explanation: str
    matching_attributes: List[str] = Field(default_factory=list)
    conflicting_attributes: List[str] = Field(default_factory=list)


class GeminiChallengeQuestion(BaseModel):
    id: str
    prompt: str
    hint: Optional[str] = None
    focus_attribute: str


class GeminiQuestionSet(BaseModel):
    questions: List[GeminiChallengeQuestion]


class GeminiQuestionVerdict(BaseModel):
    question_id: str
    score: float = Field(ge=0.0, le=1.0)
    rationale: str


class GeminiClaimEvaluation(BaseModel):
    overall_score: float = Field(ge=0.0, le=1.0)
    approved: bool
    summary: str
    per_question: List[GeminiQuestionVerdict] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Gemini Multimodal & Reasoning Client
# ---------------------------------------------------------------------------
class GeminiDetectiveService:
    """Wrapper over google-genai with structured schemas and clean fallbacks."""

    def _get_client(self):
        settings = get_settings()
        if not settings.gemini_configured:
            return None, settings
        from google import genai

        return genai.Client(api_key=settings.gemini_api_key), settings

    @staticmethod
    def _guess_mime(image_path: Optional[str], image_bytes: bytes) -> str:
        if image_bytes[:8] == b"\x89PNG\r\n\x1a\n":
            return "image/png"
        if image_bytes[:4] == b"RIFF" and image_bytes[8:12] == b"WEBP":
            return "image/webp"
        if image_path and image_path.lower().endswith(".png"):
            return "image/png"
        return "image/jpeg"

    def analyze_item(
        self,
        *,
        report_type: str,
        title: str,
        description: str,
        category: str,
        brand: Optional[str],
        color: Optional[str],
        distinguishing_features: List[str],
        image_bytes: Optional[bytes] = None,
        image_path: Optional[str] = None,
    ) -> tuple[dict[str, Any], List[str], str]:
        """Analyze an item using Gemini Vision + text, returning (analysis_dict, private_facts, mode)."""
        client, settings = self._get_client()
        if client is not None:
            try:
                from google.genai import types

                prompt = (
                    "You are the IntakeVisionAgent for a campus Lost & Found Detective system.\n"
                    f"Report type: {report_type}\n"
                    f"Title: {title}\n"
                    f"Description: {description}\n"
                    f"User-selected category: {category}\n"
                    f"Brand hint: {brand or 'unknown'}\n"
                    f"Color hint: {color or 'unknown'}\n"
                    f"User features: {', '.join(distinguishing_features) or 'none'}\n\n"
                    "Analyze the item (and image if attached). Extract normalized attributes, visible markings, "
                    "and 3 concise `private_verification_facts` (details like sticker placement, contents inside "
                    "a pouch/wallet, lockscreen/case wear, or inscription) that can verify true ownership "
                    "without leaking them publicly."
                )

                contents: list[Any] = [prompt]
                if image_bytes:
                    mime = self._guess_mime(image_path, image_bytes)
                    contents.append(types.Part.from_bytes(data=image_bytes, mime_type=mime))

                response = client.models.generate_content(
                    model=settings.gemini_model,
                    contents=contents,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=GeminiItemAnalysis,
                        temperature=0.2,
                    ),
                )
                parsed = GeminiItemAnalysis.model_validate_json(response.text)
                analysis_dict = parsed.model_dump(exclude={"private_verification_facts"})
                analysis_dict["ai_engine"] = settings.gemini_model
                return analysis_dict, parsed.private_verification_facts, "gemini"
            except Exception as exc:
                logger.warning("Gemini analyze_item fallback activated: %s", exc)

        # Heuristic deterministic fallback when GEMINI_API_KEY is unset or unavailable
        tokens = [f.strip() for f in distinguishing_features if f.strip()]
        if not tokens:
            tokens = [s.strip() for s in re.split(r"[.;,]", description) if len(s.strip()) > 6][:3]

        analysis = {
            "category": category or "Other",
            "brand": brand,
            "primary_color": color,
            "condition": "Reported via intake form",
            "visible_identifiers": tokens[:3],
            "distinguishing_features": tokens,
            "summary": f"{color or ''} {brand or ''} {title}".strip(),
            "ai_engine": "heuristic_fallback",
        }
        return analysis, tokens[:3], "heuristic_fallback"

    def evaluate_match(
        self,
        *,
        lost_item: dict[str, Any],
        found_item: dict[str, Any],
        visual_score: float,
        spatiotemporal_score: float,
    ) -> tuple[float, str, dict[str, Any], str]:
        """Compute semantic alignment score and detective explanation for a lost/found pair."""
        client, settings = self._get_client()
        if client is not None:
            try:
                from google.genai import types

                prompt = (
                    "You are the MatchingDetectiveAgent comparing a LOST item and a FOUND item.\n"
                    "Evaluate semantic compatibility (0.0 to 1.0) based on category, brand, color, "
                    "distinguishing traits, and descriptions. Do NOT reveal any private verification facts.\n\n"
                    f"LOST ITEM:\n{json.dumps({k: lost_item.get(k) for k in ('title','category','brand','color','description','distinguishing_features','location_name','event_timestamp')}, default=str)}\n\n"
                    f"FOUND ITEM:\n{json.dumps({k: found_item.get(k) for k in ('title','category','brand','color','description','distinguishing_features','location_name','event_timestamp')}, default=str)}\n\n"
                    f"CLIP visual similarity: {visual_score:.3f}\n"
                    f"Spatiotemporal score: {spatiotemporal_score:.3f}\n"
                )
                response = client.models.generate_content(
                    model=settings.gemini_model,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=GeminiMatchEvaluation,
                        temperature=0.15,
                    ),
                )
                parsed = GeminiMatchEvaluation.model_validate_json(response.text)
                signals = {
                    "matching_attributes": parsed.matching_attributes,
                    "conflicting_attributes": parsed.conflicting_attributes,
                    "engine": settings.gemini_model,
                }
                return parsed.semantic_score, parsed.explanation, signals, "gemini"
            except Exception as exc:
                logger.warning("Gemini evaluate_match fallback activated: %s", exc)

        # Heuristic semantic similarity
        score = 0.25
        matching: List[str] = []
        conflicts: List[str] = []

        if (lost_item.get("category") or "").lower() == (found_item.get("category") or "").lower():
            score += 0.30
            matching.append(f"Category: {lost_item.get('category')}")
        else:
            conflicts.append("Category mismatch")

        lost_brand = (lost_item.get("brand") or "").strip().lower()
        found_brand = (found_item.get("brand") or "").strip().lower()
        if lost_brand and found_brand:
            if lost_brand == found_brand:
                score += 0.20
                matching.append(f"Brand: {found_item.get('brand')}")
            else:
                conflicts.append("Brand differs")

        lost_color = (lost_item.get("color") or "").strip().lower()
        found_color = (found_item.get("color") or "").strip().lower()
        if lost_color and found_color:
            if lost_color in found_color or found_color in lost_color:
                score += 0.15
                matching.append(f"Color: {found_item.get('color')}")
            else:
                conflicts.append("Color differs")

        lost_words = set(re.findall(r"[a-z0-9]{3,}", f"{lost_item.get('title','')} {lost_item.get('description','')}".lower()))
        found_words = set(re.findall(r"[a-z0-9]{3,}", f"{found_item.get('title','')} {found_item.get('description','')}".lower()))
        overlap = lost_words & found_words
        if overlap:
            score += min(0.25, len(overlap) * 0.04)
            matching.append(f"Keyword overlap: {', '.join(sorted(list(overlap))[:5])}")

        score = max(0.0, min(1.0, round(score, 4)))
        explanation = (
            f"Automated attribute comparison scored {score:.0%} semantic alignment"
            + (f" ({'; '.join(matching)})." if matching else ".")
        )
        return score, explanation, {"matching_attributes": matching, "conflicting_attributes": conflicts, "engine": "heuristic_fallback"}, "heuristic_fallback"

    def generate_verification_questions(
        self,
        *,
        found_item: dict[str, Any],
        lost_item: dict[str, Any],
        private_facts: List[str],
    ) -> tuple[List[dict[str, Any]], str]:
        """Generate 3 private ownership verification questions without exposing ground truth."""
        client, settings = self._get_client()
        if client is not None:
            try:
                from google.genai import types

                prompt = (
                    "You are VerificationChallengeAgent. Generate exactly 3 private ownership verification "
                    "questions for a claimant trying to recover a FOUND item. Questions must test details that "
                    "only the real owner would know (based on the found item's private verification facts and "
                    "description), WITHOUT revealing the answers in the question or hint.\n\n"
                    f"Found Item Title: {found_item.get('title')}\n"
                    f"Found Item Description: {found_item.get('description')}\n"
                    f"Private Verification Facts (GROUND TRUTH - DO NOT LEAK): {json.dumps(private_facts)}\n"
                    f"Claimant's Lost Report Title: {lost_item.get('title')}\n"
                )
                response = client.models.generate_content(
                    model=settings.gemini_model,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=GeminiQuestionSet,
                        temperature=0.2,
                    ),
                )
                parsed = GeminiQuestionSet.model_validate_json(response.text)
                return [q.model_dump() for q in parsed.questions[:4]], "gemini"
            except Exception as exc:
                logger.warning("Gemini generate_verification_questions fallback activated: %s", exc)

        questions = [
            {
                "id": "q1",
                "prompt": "Describe any stickers, engravings, scuffs, case markings, or unique identifiers on the item.",
                "hint": "Mention exact placement or wording if any.",
                "focus_attribute": "distinguishing_features",
            },
            {
                "id": "q2",
                "prompt": "What specific contents, accessories, cards, or files are inside or attached to the item?",
                "hint": "Include small details not visible from the outside.",
                "focus_attribute": "contents_and_accessories",
            },
            {
                "id": "q3",
                "prompt": f"Roughly what time and exact spot near {found_item.get('location_name', 'campus')} did you last have it?",
                "hint": "Room, floor, or table helps confirm chain of custody.",
                "focus_attribute": "last_seen_context",
            },
        ]
        return questions, "heuristic_fallback"

    def evaluate_claim_answers(
        self,
        *,
        found_item: dict[str, Any],
        private_facts: List[str],
        questions: List[dict[str, Any]],
        answers: List[dict[str, Any]],
    ) -> tuple[dict[str, Any], float, bool, str]:
        """Evaluate claimant answers against found item ground truth & private facts."""
        client, settings = self._get_client()
        if client is not None:
            try:
                from google.genai import types

                prompt = (
                    "You are VerificationChallengeAgent evaluating a claimant's ownership answers.\n"
                    "Compare the claimant's answers against the found item details and private verification facts. "
                    "Approve (`approved: true`) if `overall_score >= 0.70` and answers demonstrate genuine ownership "
                    "knowledge without major contradictions.\n\n"
                    f"Found Item: {json.dumps({k: found_item.get(k) for k in ('title','category','brand','color','description','distinguishing_features','location_name')}, default=str)}\n"
                    f"Private Verification Facts: {json.dumps(private_facts)}\n"
                    f"Questions: {json.dumps(questions)}\n"
                    f"Claimant Answers: {json.dumps(answers)}\n"
                )
                response = client.models.generate_content(
                    model=settings.gemini_model,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=GeminiClaimEvaluation,
                        temperature=0.1,
                    ),
                )
                parsed = GeminiClaimEvaluation.model_validate_json(response.text)
                eval_dict = parsed.model_dump()
                eval_dict["engine"] = settings.gemini_model
                return eval_dict, parsed.overall_score, parsed.approved, "gemini"
            except Exception as exc:
                logger.warning("Gemini evaluate_claim_answers fallback activated: %s", exc)

        # Heuristic token-match evaluator
        ground_truth_text = " ".join(
            [
                str(found_item.get("title", "")),
                str(found_item.get("description", "")),
                str(found_item.get("brand", "")),
                str(found_item.get("color", "")),
                " ".join(found_item.get("distinguishing_features") or []),
                " ".join(private_facts or []),
            ]
        ).lower()
        truth_tokens = set(re.findall(r"[a-z0-9]{3,}", ground_truth_text))

        per_q = []
        total = 0.0
        for ans in answers:
            ans_text = str(ans.get("answer", "")).lower()
            ans_tokens = set(re.findall(r"[a-z0-9]{3,}", ans_text))
            hits = ans_tokens & truth_tokens
            if len(ans_text.strip()) < 4:
                q_score = 0.1
                rationale = "Answer too brief to verify ownership."
            elif hits:
                q_score = min(1.0, 0.55 + 0.15 * len(hits))
                rationale = f"Matched verified item details ({', '.join(sorted(list(hits))[:4])})."
            else:
                q_score = 0.40
                rationale = "Plausible detail, awaiting corroboration with private item markers."
            total += q_score
            per_q.append(
                {
                    "question_id": ans.get("question_id", ""),
                    "score": round(q_score, 3),
                    "rationale": rationale,
                }
            )

        overall = round(total / max(1, len(answers)), 3)
        approved = overall >= 0.70
        eval_dict = {
            "overall_score": overall,
            "approved": approved,
            "summary": (
                "Ownership challenge passed; item details match private records."
                if approved
                else "Insufficient corroboration with hidden verification attributes."
            ),
            "per_question": per_q,
            "engine": "heuristic_fallback",
        }
        return eval_dict, overall, approved, "heuristic_fallback"


gemini_service = GeminiDetectiveService()
