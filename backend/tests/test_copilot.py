"""Tests for the Action-Oriented Workspace Copilot Agent and Prep Brief persistence."""
from __future__ import annotations

from app.agents.coach_agent import CoachingSummary
from app.agents.copilot_agent import (
    CopilotPlan,
    CrashPlanPayload,
    CrashSlotItem,
    LikelyQuestionItem,
    PlannedToolCall,
    PrepPackPayload,
)
from app.agents.evaluator_agent import AnswerEvaluationResult
from app.agents.interviewer_agent import InterviewerDecision
from app.rag.retriever import RetrievedChunk
from app.schemas.interview import RoadmapItem
from app.schemas.resume import ResumeProfile


def test_copilot_prep_brief_multi_tool_and_isolation(client, monkeypatch):
    from app.services import copilot_service, interview_service, report_service, resume_service

    monkeypatch.setattr(resume_service, "extract_pdf_text", lambda _b: "Python FastAPI Redis PostgreSQL candidate resume")
    monkeypatch.setattr(
        resume_service,
        "_parse_resume_with_llm",
        lambda _t: ResumeProfile(
            personal_info={"full_name": "Ranjeet Candidate"},
            programming_languages=["Python"],
            frameworks_technologies=["FastAPI", "Redis"],
        ),
    )

    class _StubRetriever:
        chunk_count = 1

        def retrieve(self, *_args, **_kwargs):
            return [
                RetrievedChunk(
                    text="Use RDB snapshots and AOF logs for Redis durability.",
                    score=0.85,
                    metadata={"title": "Backend API & Redis Guide", "topic": "redis", "category": "technical"},
                )
            ]

        def retrieve_resume_jd_chunks(self, *_args, **_kwargs):
            return [
                RetrievedChunk(
                    text="Built FastAPI caching layer with Redis.",
                    score=0.70,
                    metadata={"title": "Candidate Resume", "topic": "session-context", "category": "candidate"},
                )
            ]

    monkeypatch.setattr(interview_service, "get_retriever", lambda: _StubRetriever())
    monkeypatch.setattr(copilot_service, "get_retriever", lambda: _StubRetriever())
    monkeypatch.setattr(
        interview_service,
        "generate_next_question",
        lambda **kwargs: InterviewerDecision(
            question_text=f"Explain {kwargs.get('focus_topic') or 'FastAPI async lifecycle'}?",
            category="Technical",
            difficulty=kwargs["difficulty"],
            is_followup=False,
        ),
    )
    monkeypatch.setattr(
        interview_service,
        "evaluate_answer",
        lambda **_kwargs: AnswerEvaluationResult(
            technical_accuracy=2,
            completeness=2,
            clarity=3,
            depth=2,
            relevance=4,
            strengths=["On topic"],
            missing_points=["AOF rewrite policy", "cache invalidation"],
            feedback="Needs deeper persistence tradeoffs.",
            recommended_next_action="continue",
        ),
    )
    monkeypatch.setattr(
        report_service,
        "generate_coaching_report",
        lambda **_kwargs: CoachingSummary(
            strengths=["Relevant overview"],
            weaknesses=["Redis persistence depth"],
            missing_concepts=["AOF rewrite policy"],
            recommendations=[
                RoadmapItem(
                    weak_topic="Redis Caching",
                    priority="High",
                    action_plan="Study RDB and AOF tradeoffs.",
                    recommended_resources=["Redis Docs"],
                )
            ],
        ),
    )

    # User A registers and uploads v1 and v2 resumes
    reg_a = client.post("/api/v1/auth/register", json={"name": "User A", "email": "a@example.com", "password": "password123"})
    headers_a = {"Authorization": f"Bearer {reg_a.json()['access_token']}"}
    r1 = client.post("/api/v1/resume/upload", headers=headers_a, files={"file": ("cv_v1.pdf", b"%PDF-1.4 v1 content", "application/pdf")})
    assert r1.status_code == 201
    r2 = client.post("/api/v1/resume/upload", headers=headers_a, files={"file": ("cv_v2.pdf", b"%PDF-1.4 v2 content", "application/pdf")})
    assert r2.status_code == 201
    r2_id = r2.json()["resume"]["id"]

    # Complete one low-scoring Backend interview so Copilot has real history
    s = client.post(
        "/api/v1/interview/start",
        headers=headers_a,
        json={"resume_id": r2_id, "job_role": "Backend Developer", "interview_type": "Technical", "difficulty": "Intermediate", "duration_minutes": 12},
    )
    sid = s.json()["session"]["id"]
    qid = s.json()["current_question"]["id"]
    client.post(f"/api/v1/interview/{sid}/answer", headers=headers_a, json={"question_id": qid, "answer_text": "Redis is fast."})
    client.post(f"/api/v1/interview/{sid}/finish", headers=headers_a)

    # Stub Copilot planner & synthesizers
    monkeypatch.setattr(
        copilot_service,
        "plan_copilot_actions",
        lambda **_kwargs: CopilotPlan(
            tool_calls=[
                PlannedToolCall(tool="generate_prep_brief", job_role="Backend Developer", resume_version=2),
                PlannedToolCall(tool="auto_bookmark_weak", score_threshold=3.0),
                PlannedToolCall(tool="build_crash_study_plan", job_role="Backend Developer", hours_available=3),
                PlannedToolCall(tool="start_drill_session", job_role="Backend Developer", focus_topic="AOF rewrite policy", target_questions=3),
            ]
        ),
    )
    monkeypatch.setattr(
        copilot_service,
        "synthesize_prep_pack_content",
        lambda **kwargs: PrepPackPayload(
            title=f"Night-Before Prep Pack — {kwargs['job_role']}",
            executive_summary="Focus on Redis persistence tradeoffs while pitching your FastAPI architecture.",
            strengths_to_pitch=["FastAPI backend experience"],
            weak_areas_to_fix=["Redis AOF rewrite policy"],
            likely_questions=[
                LikelyQuestionItem(
                    question="Compare RDB vs AOF in Redis.",
                    why_asked="Recurring gap in past Backend interview.",
                    key_points=["fsync intervals", "point-in-time recovery"],
                )
            ],
            study_checklist=["Review Redis durability notes"],
        ),
    )
    monkeypatch.setattr(
        copilot_service,
        "synthesize_crash_plan_content",
        lambda **kwargs: CrashPlanPayload(
            title=f"{kwargs['hours_available']}-Hour Crash Plan",
            executive_summary="Prioritize SQL foundations then Redis persistence.",
            schedule=[
                CrashSlotItem(slot="Hour 1", topic="SQL & Indexing", focus="B-Tree fundamentals", action="Review index selectivity"),
                CrashSlotItem(slot="Hours 2-3", topic="Redis Caching", focus="RDB vs AOF", action="Run 3-Q drill"),
            ],
            quick_win_tips=["Explain tradeoffs before code syntax"],
        ),
    )
    monkeypatch.setattr(
        copilot_service,
        "synthesize_copilot_reply",
        lambda **_kwargs: "I generated your Backend prep pack using v2, bookmarked weak questions, built a 3-hour crash plan, and launched a 3-question drill.",
    )

    res = client.post(
        "/api/v1/copilot/command",
        headers=headers_a,
        json={
            "command": "Tomorrow is my Backend interview using resume v2. Make prep notes, bookmark weak questions under 3, give a 3 hour crash plan, and start a drill.",
            "job_description": "Need Python, FastAPI, Redis, SQL",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert set(data["actions_executed"]) == {
        "generate_prep_brief",
        "auto_bookmark_weak",
        "build_crash_study_plan",
        "start_drill_session",
    }
    assert len(data["briefs_created"]) == 2
    assert data["briefs_created"][0]["resume_id"] == r2_id
    assert data["launched_session_id"] is not None
    assert "Backend API & Redis Guide" in data["rag_sources"]

    # Confirm weak question was automatically bookmarked
    bms = client.get("/api/v1/interview/bookmarks", headers=headers_a)
    assert bms.status_code == 200
    assert len(bms.json()) == 1

    # Confirm saved briefs list and User B cross-account isolation
    briefs_a = client.get("/api/v1/copilot/briefs", headers=headers_a)
    assert briefs_a.status_code == 200
    assert len(briefs_a.json()) == 2
    brief_id = briefs_a.json()[0]["id"]

    reg_b = client.post("/api/v1/auth/register", json={"name": "User B", "email": "b@example.com", "password": "password123"})
    headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}
    briefs_b = client.get("/api/v1/copilot/briefs", headers=headers_b)
    assert briefs_b.status_code == 200
    assert briefs_b.json() == []

    del_forbidden = client.delete(f"/api/v1/copilot/briefs/{brief_id}", headers=headers_b)
    assert del_forbidden.status_code == 404

    del_ok = client.delete(f"/api/v1/copilot/briefs/{brief_id}", headers=headers_a)
    assert del_ok.status_code == 204
