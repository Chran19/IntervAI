"""Agent 3: Coach Agent — post-interview synthesis and skill improvement roadmap."""
from __future__ import annotations

import json
from typing import Any

from pydantic import BaseModel, Field

from app.llm.llm_client import get_llm_client
from app.schemas.interview import RoadmapItem

COACH_SYSTEM_PROMPT = (
    "You are an actionable career & interview coach. "
    "Analyze the completed interview's actual question-level evaluations and missing concepts. "
    "Do NOT invent generic weaknesses that did not appear in the interview. "
    "Return valid JSON only."
)


class CoachingSummary(BaseModel):
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)
    missing_concepts: list[str] = Field(default_factory=list)
    recommendations: list[RoadmapItem] = Field(default_factory=list)


def generate_coaching_report(
    *,
    job_role: str,
    interview_type: str,
    overall_score: float,
    competency_data: dict[str, float],
    evaluated_turns: list[dict[str, Any]],
) -> CoachingSummary:
    """Synthesize final strengths, weak areas, and prioritized improvement roadmap."""
    client = get_llm_client()

    payload = {
        "job_role": job_role,
        "interview_type": interview_type,
        "overall_score_out_of_5": overall_score,
        "dimension_averages": competency_data,
        "evaluated_turns": evaluated_turns,
    }

    user_prompt = (
        "Produce a structured post-interview coaching summary as JSON with exact keys:\n"
        "{\n"
        '  "strengths": [string],\n'
        '  "weaknesses": [string],\n'
        '  "missing_concepts": [string],\n'
        '  "recommendations": [\n'
        "    {\n"
        '      "weak_topic": string,\n'
        '      "priority": "High" | "Medium" | "Low",\n'
        '      "action_plan": string,\n'
        '      "recommended_resources": [string]\n'
        "    }\n"
        "  ]\n"
        "}\n\n"
        f"Session Evidence:\n{json.dumps(payload, ensure_ascii=False)}"
    )

    raw = client.chat_json(
        system_prompt=COACH_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        tier="reasoning",
        temperature=0.2,
        max_tokens=1400,
    )
    return CoachingSummary.model_validate(raw)


class ModelAnswerOutput(BaseModel):
    ideal_answer: str
    key_points: list[str] = Field(default_factory=list)


def generate_model_answer(
    *,
    job_role: str,
    question_text: str,
    category: str,
    rag_context: str,
) -> ModelAnswerOutput:
    """Generate a concise rubric-grounded model answer for post-interview study."""
    client = get_llm_client()
    payload = {
        "job_role": job_role,
        "category": category,
        "question": question_text,
        "reference_rubric": rag_context,
    }
    user_prompt = (
        "Provide a clear, senior-level model answer and 3-5 key rubric points as JSON:\n"
        '{"ideal_answer": string, "key_points": [string]}\n\n'
        f"Input:\n{json.dumps(payload, ensure_ascii=False)}"
    )
    raw = client.chat_json(
        system_prompt="You are a principal engineer writing concise, accurate interview model answers.",
        user_prompt=user_prompt,
        tier="reasoning",
        temperature=0.2,
        max_tokens=900,
    )
    return ModelAnswerOutput.model_validate(raw)


def report_persona_chat(
    *,
    persona: str,
    job_role: str,
    overall_score: float,
    strengths: list[str],
    weaknesses: list[str],
    missing_concepts: list[str],
    message: str,
    history: list[dict[str, str]],
) -> str:
    """Interactive post-interview review chat as Coach or Hiring Manager."""
    client = get_llm_client()
    persona_key = persona.strip().lower()
    if persona_key == "hiring_manager":
        sys_prompt = (
            "You are a candid Senior Hiring Manager reviewing this candidate's completed mock interview. "
            "Explain hiring bar decisions, why specific answers fell short or stood out, and how to pass next time. "
            "Ground every point strictly in the session evidence provided."
        )
    else:
        sys_prompt = (
            "You are the candidate's Interview Coach. Help them rewrite weak answers, practice missed concepts, "
            "and prioritize what to study next based strictly on their completed interview report."
        )

    context = {
        "job_role": job_role,
        "overall_score": overall_score,
        "strengths": strengths,
        "weaknesses": weaknesses,
        "missing_concepts": missing_concepts,
        "conversation_history": history[-6:],
        "candidate_question": message,
    }
    return client.chat(
        system_prompt=sys_prompt,
        user_prompt=f"Respond concisely and specifically to candidate_question using this report context:\n{json.dumps(context, ensure_ascii=False)}",
        tier="reasoning",
        temperature=0.3,
        max_tokens=700,
    )
