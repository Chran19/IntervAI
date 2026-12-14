"""Agent 2: Evaluator Agent — rubric-grounded scoring of candidate answers."""
from __future__ import annotations

import json
from pydantic import BaseModel, Field

from app.llm.llm_client import get_llm_client
from app.rag.retriever import RetrievedChunk

EVALUATOR_SYSTEM_PROMPT = (
    "You are an objective senior interview evaluator. "
    "Grade the candidate's answer strictly against the question, target role, and retrieved rubric/reference material. "
    "Score each dimension from 1 (poor/off-topic) to 5 (thorough, accurate, senior-level clarity). "
    "Return valid JSON only."
)


class AnswerEvaluationResult(BaseModel):
    technical_accuracy: int = Field(ge=1, le=5)
    completeness: int = Field(ge=1, le=5)
    clarity: int = Field(ge=1, le=5)
    depth: int = Field(ge=1, le=5)
    relevance: int = Field(ge=1, le=5)
    strengths: list[str] = Field(default_factory=list)
    missing_points: list[str] = Field(default_factory=list)
    feedback: str
    recommended_next_action: str = "continue"


def evaluate_answer(
    *,
    job_role: str,
    interview_type: str,
    difficulty: str,
    question_text: str,
    answer_text: str,
    rag_chunks: list[RetrievedChunk],
) -> AnswerEvaluationResult:
    """Evaluate a single Q&A turn using Groq and RAG-retrieved reference criteria."""
    client = get_llm_client()

    rag_context = (
        "\n\n".join(
            f"[{c.metadata.get('title', 'Rubric')} | {c.metadata.get('topic', '')}]\n{c.text}"
            for c in rag_chunks
        )
        if rag_chunks
        else "No specific rubric chunk matched; evaluate using standard 1-5 engineering rubric."
    )

    payload = {
        "job_role": job_role,
        "interview_type": interview_type,
        "difficulty": difficulty,
        "question": question_text,
        "candidate_answer": answer_text,
        "reference_material": rag_context,
    }

    user_prompt = (
        "Evaluate the candidate answer and return a JSON object with these exact keys:\n"
        "{\n"
        '  "technical_accuracy": int (1-5),\n'
        '  "completeness": int (1-5),\n'
        '  "clarity": int (1-5),\n'
        '  "depth": int (1-5),\n'
        '  "relevance": int (1-5),\n'
        '  "strengths": [string],\n'
        '  "missing_points": [string],\n'
        '  "feedback": string,\n'
        '  "recommended_next_action": "harder" | "continue" | "easier" | "followup" | "redirect"\n'
        "}\n\n"
        f"Input:\n{json.dumps(payload, ensure_ascii=False)}"
    )

    raw = client.chat_json(
        system_prompt=EVALUATOR_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        tier="reasoning",
        temperature=0.1,
        max_tokens=900,
    )
    return AnswerEvaluationResult.model_validate(raw)
