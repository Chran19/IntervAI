"""Agent 1: Interviewer Agent — generates context-aware questions and adaptive follow-ups."""
from __future__ import annotations

import json
from typing import Any

from pydantic import BaseModel

from app.llm.llm_client import get_llm_client
from app.rag.retriever import RetrievedChunk

INTERVIEWER_SYSTEM_PROMPT = (
    "You are a disciplined technical & behavioral interviewer conducting a realistic 1-on-1 interview. "
    "Ask exactly ONE clear, concise question at a time. "
    "Ground your question in the candidate's actual resume projects/skills, the target job role/JD, "
    "and any provided reference knowledge. Never repeat a previously asked question. "
    "Do NOT reveal evaluation scores or answer hints. Return valid JSON only."
)


class InterviewerDecision(BaseModel):
    question_text: str
    category: str
    difficulty: str
    is_followup: bool = False


def compute_next_difficulty(current_difficulty: str, recent_scores: list[float], last_action: str | None) -> str:
    """Adapt difficulty using multi-turn performance signals rather than a single outlier."""
    levels = ["Beginner", "Intermediate", "Advanced"]
    idx = levels.index(current_difficulty) if current_difficulty in levels else 1

    if len(recent_scores) >= 2:
        avg_recent = sum(recent_scores[-2:]) / 2.0
        if avg_recent >= 4.2 and last_action == "harder" and idx < 2:
            return levels[idx + 1]
        if avg_recent <= 2.3 and last_action == "easier" and idx > 0:
            return levels[idx - 1]
    return levels[idx]


def generate_next_question(
    *,
    resume_profile: dict[str, Any],
    job_role: str,
    job_description: str | None,
    interview_type: str,
    difficulty: str,
    sequence_number: int,
    target_questions: int,
    previous_turns: list[dict[str, Any]],
    rag_chunks: list[RetrievedChunk],
    last_evaluation: dict[str, Any] | None = None,
    focus_topic: str | None = None,
) -> InterviewerDecision:
    """Invoke Groq reasoning model to produce the next interview question."""
    client = get_llm_client()

    rag_context = (
        "\n\n".join(
            f"[{c.metadata.get('title', 'Reference')} | {c.metadata.get('topic', '')}]\n{c.text}"
            for c in rag_chunks
        )
        if rag_chunks
        else "No specific reference material retrieved; use general engineering interview standards."
    )

    asked_questions = [t["question_text"] for t in previous_turns]
    recent_history = previous_turns[-3:]

    prompt_payload = {
        "job_role": job_role,
        "job_description": (job_description or "")[:2000],
        "interview_type": interview_type,
        "target_difficulty": difficulty,
        "focus_drill_topic": focus_topic,
        "question_number": sequence_number,
        "total_questions": target_questions,
        "candidate_profile": {
            "skills": resume_profile.get("technical_skills", [])
            + resume_profile.get("programming_languages", [])
            + resume_profile.get("frameworks_technologies", []),
            "projects": resume_profile.get("projects", [])[:4],
            "experience": resume_profile.get("professional_experience", [])[:3],
            "internships": resume_profile.get("internships", [])[:3],
        },
        "previously_asked_questions": asked_questions,
        "recent_turns": recent_history,
        "last_evaluation_signal": last_evaluation,
        "retrieved_knowledge": rag_context,
    }

    user_prompt = (
        "Generate the next interview question as JSON with exact keys:\n"
        '{"question_text": string, "category": string, "difficulty": "Beginner|Intermediate|Advanced", "is_followup": boolean}\n\n'
        "Rules:\n"
        "- Ask ONE focused question.\n"
        "- If focus_drill_topic is provided, keep this entire drill strictly focused on testing and deepening that exact topic.\n"
        "- If job_description is provided, prioritize skills, tools, and responsibilities explicitly requested in the job_description compared against the candidate_profile.\n"
        "- If last_evaluation_signal recommends 'followup' or 'redirect', ask a targeted follow-up on the prior answer.\n"
        "- Otherwise move to an uncovered skill, project, or job requirement.\n"
        "- Never repeat or paraphrase any question in previously_asked_questions.\n\n"
        f"Context:\n{json.dumps(prompt_payload, ensure_ascii=False)}"
    )

    data = client.chat_json(
        system_prompt=INTERVIEWER_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        tier="reasoning",
        temperature=0.35,
        max_tokens=500,
    )
    return InterviewerDecision.model_validate(
        {
            "question_text": str(data.get("question_text", "")).strip(),
            "category": str(data.get("category") or interview_type),
            "difficulty": str(data.get("difficulty") or difficulty),
            "is_followup": bool(data.get("is_followup", False)),
        }
    )
