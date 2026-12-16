"""Agent 4: Action-Oriented Copilot Agent — tool planning, prep-pack synthesis, and crash plans."""
from __future__ import annotations

import json
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.llm.llm_client import get_llm_client
from app.rag.retriever import RetrievedChunk

ToolName = Literal[
    "generate_prep_brief",
    "build_crash_study_plan",
    "diagnose_history",
    "analyze_jd_fit",
    "auto_bookmark_weak",
    "start_drill_session",
    "start_mock_interview",
    "search_knowledge",
]


class PlannedToolCall(BaseModel):
    tool: ToolName
    job_role: str | None = None
    resume_version: int | None = None
    resume_query: str | None = None
    focus_topic: str | None = None
    hours_available: int | None = None
    difficulty: Literal["Beginner", "Intermediate", "Advanced"] = "Intermediate"
    interview_type: Literal["Technical", "HR", "Behavioral", "Project-based"] = "Technical"
    target_questions: int | None = None
    score_threshold: float = 3.0
    knowledge_query: str | None = None


class CopilotPlan(BaseModel):
    tool_calls: list[PlannedToolCall] = Field(default_factory=list)
    clarification_needed: str | None = None


class LikelyQuestionItem(BaseModel):
    question: str
    why_asked: str
    key_points: list[str] = Field(default_factory=list)


class PrepPackPayload(BaseModel):
    title: str
    executive_summary: str
    strengths_to_pitch: list[str] = Field(default_factory=list)
    weak_areas_to_fix: list[str] = Field(default_factory=list)
    likely_questions: list[LikelyQuestionItem] = Field(default_factory=list)
    study_checklist: list[str] = Field(default_factory=list)


class CrashSlotItem(BaseModel):
    slot: str
    topic: str
    focus: str
    action: str


class CrashPlanPayload(BaseModel):
    title: str
    executive_summary: str
    schedule: list[CrashSlotItem] = Field(default_factory=list)
    quick_win_tips: list[str] = Field(default_factory=list)


def plan_copilot_actions(
    *,
    command: str,
    history: list[dict[str, str]],
    resumes_meta: list[dict[str, Any]],
    recent_history_meta: list[dict[str, Any]],
    bookmarks_count: int,
) -> CopilotPlan:
    """Route a natural voice/text command into concrete IntervAI backend tool calls."""
    client = get_llm_client()

    payload = {
        "user_command": command,
        "recent_conversation": history[-6:],
        "available_resumes": resumes_meta,
        "recent_interviews": recent_history_meta[:8],
        "saved_bookmarks_count": bookmarks_count,
    }

    system_prompt = (
        "You are the intent planner for IntervAI's Action Copilot. "
        "Translate the user's natural request into 1 to 4 ordered backend tool calls. "
        "Available tools:\n"
        "1. generate_prep_brief: Build night-before prep notes/cheat-sheet using resume + past weak areas + RAG.\n"
        "2. build_crash_study_plan: Build a time-boxed study plan (set hours_available, e.g. 3) using prerequisite DAG + weaknesses.\n"
        "3. diagnose_history: Analyze score trends, weak rubric dimensions, and recurring gaps across past interviews.\n"
        "4. analyze_jd_fit: Compare candidate resume against target job_role/JD for matched & missing skills.\n"
        "5. auto_bookmark_weak: Bookmark past questions scoring <= score_threshold (default 3.0) into revision bookmarks.\n"
        "6. start_drill_session: Launch a focused mini-interview (set focus_topic and target_questions, default 3).\n"
        "7. start_mock_interview: Launch a full mock interview (job_role, interview_type, difficulty).\n"
        "8. search_knowledge: Retrieve reference concepts/rubrics from FAISS KB (set knowledge_query).\n"
        "If the user mentions a resume version or number (like 'resume 28' or 'v2'), set resume_version if it matches a version or resume_query to the text.\n"
        "Return valid JSON only."
    )

    user_prompt = (
        "Return JSON with exact keys:\n"
        '{"tool_calls": [{"tool": string, "job_role": string|null, "resume_version": int|null, '
        '"resume_query": string|null, "focus_topic": string|null, "hours_available": int|null, '
        '"difficulty": "Beginner"|"Intermediate"|"Advanced", '
        '"interview_type": "Technical"|"HR"|"Behavioral"|"Project-based", '
        '"target_questions": int|null, "score_threshold": float, "knowledge_query": string|null}], '
        '"clarification_needed": string|null}\n\n'
        f"Context:\n{json.dumps(payload, ensure_ascii=False)}"
    )

    raw = client.chat_json(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        tier="reasoning",
        temperature=0.1,
        max_tokens=900,
    )
    calls: list[PlannedToolCall] = []
    for item in raw.get("tool_calls") or []:
        if not isinstance(item, dict) or "tool" not in item:
            continue
        try:
            calls.append(
                PlannedToolCall.model_validate(
                    {
                        **item,
                        "difficulty": item.get("difficulty") or "Intermediate",
                        "interview_type": item.get("interview_type") or "Technical",
                        "score_threshold": item.get("score_threshold") if item.get("score_threshold") is not None else 3.0,
                    }
                )
            )
        except Exception:
            continue
    return CopilotPlan(
        tool_calls=calls[:4],
        clarification_needed=raw.get("clarification_needed"),
    )


def synthesize_prep_pack_content(
    *,
    job_role: str,
    resume_label: str,
    resume_profile: dict[str, Any],
    job_description: str | None,
    jd_fit: dict[str, Any] | None,
    history_diagnosis: dict[str, Any],
    rag_chunks: list[RetrievedChunk],
) -> PrepPackPayload:
    """Synthesize a personalized interview prep brief from strictly verified backend evidence."""
    client = get_llm_client()

    rag_context = (
        "\n\n".join(
            f"[{c.metadata.get('title', 'Reference')} | {c.metadata.get('topic', '')}]\n{c.text}"
            for c in rag_chunks
        )
        if rag_chunks
        else "No external KB chunks matched; rely strictly on candidate resume and recorded evaluations."
    )

    payload = {
        "target_role": job_role,
        "resume_used": resume_label,
        "candidate_profile": {
            "skills": resume_profile.get("technical_skills", [])
            + resume_profile.get("programming_languages", [])
            + resume_profile.get("frameworks_technologies", []),
            "projects": resume_profile.get("projects", [])[:4],
            "experience": resume_profile.get("professional_experience", [])[:3],
            "internships": resume_profile.get("internships", [])[:3],
            "achievements": resume_profile.get("achievements", [])[:4],
        },
        "job_description_excerpt": (job_description or "")[:1800],
        "jd_skill_fit": jd_fit,
        "past_interview_diagnosis": history_diagnosis,
        "retrieved_rag_knowledge": rag_context,
    }

    system_prompt = (
        "You are an interview preparation strategist. Build an actionable, honest Night-Before Prep Pack "
        "grounded STRICTLY in the provided candidate resume, past evaluation evidence, JD gaps, and RAG guides. "
        "If past_interview_diagnosis shows 0 completed interviews, say so honestly instead of inventing past weaknesses. "
        "Return valid JSON only."
    )

    user_prompt = (
        "Return JSON with exact keys:\n"
        "{\n"
        '  "title": string,\n'
        '  "executive_summary": string (2-3 crisp sentences suitable for reading aloud),\n'
        '  "strengths_to_pitch": [string],\n'
        '  "weak_areas_to_fix": [string],\n'
        '  "likely_questions": [{"question": string, "why_asked": string, "key_points": [string]}],\n'
        '  "study_checklist": [string]\n'
        "}\n\n"
        f"Evidence:\n{json.dumps(payload, ensure_ascii=False)}"
    )

    raw = client.chat_json(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        tier="reasoning",
        temperature=0.25,
        max_tokens=1800,
    )
    return PrepPackPayload.model_validate(raw)


def synthesize_crash_plan_content(
    *,
    job_role: str,
    hours_available: int,
    history_diagnosis: dict[str, Any],
    dag_phases: list[dict[str, Any]],
    rag_chunks: list[RetrievedChunk],
) -> CrashPlanPayload:
    """Create a time-boxed study plan combining prerequisite DAG phases with weak interview spots."""
    client = get_llm_client()

    payload = {
        "target_role": job_role,
        "hours_available": hours_available,
        "past_diagnosis": history_diagnosis,
        "prerequisite_dag_phases": dag_phases,
        "rag_snippets": [
            {"title": c.metadata.get("title", "Guide"), "text": c.text[:500]}
            for c in rag_chunks[:4]
        ],
    }

    system_prompt = (
        "You are a focused technical study planner. Allocate the candidate's exact available hours "
        "in prerequisite order (foundations before advanced topics), prioritizing verified weak concepts. "
        "Return valid JSON only."
    )

    user_prompt = (
        "Return JSON with exact keys:\n"
        "{\n"
        '  "title": string,\n'
        '  "executive_summary": string,\n'
        '  "schedule": [{"slot": string, "topic": string, "focus": string, "action": string}],\n'
        '  "quick_win_tips": [string]\n'
        "}\n\n"
        f"Input:\n{json.dumps(payload, ensure_ascii=False)}"
    )

    raw = client.chat_json(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        tier="reasoning",
        temperature=0.2,
        max_tokens=1400,
    )
    return CrashPlanPayload.model_validate(raw)


def synthesize_copilot_reply(
    *,
    command: str,
    executed_summaries: list[dict[str, Any]],
    clarification_needed: str | None = None,
) -> str:
    """Produce a concise, helpful response summarizing executed backend tool results."""
    client = get_llm_client()

    payload = {
        "user_command": command,
        "clarification_needed": clarification_needed,
        "executed_tool_results": executed_summaries,
    }

    return client.chat(
        system_prompt=(
            "You are IntervAI's Workspace Copilot. Summarize ONLY the actions and real data returned in "
            "executed_tool_results. NEVER write a dense wall-of-text paragraph. "
            "Always format your reply strictly using clear Markdown topic headings (### Heading) and concise, "
            "scannable bullet points (- **Key Point:** detail). If multiple topics or tools were executed, give "
            "each topic its own ### Heading followed by 2-5 crisp bullet points. "
            "Never invent metrics, resumes, or sessions that do not appear in executed_tool_results."
        ),
        user_prompt=json.dumps(payload, ensure_ascii=False),
        tier="reasoning",
        temperature=0.25,
        max_tokens=750,
        json_mode=False,
    )
