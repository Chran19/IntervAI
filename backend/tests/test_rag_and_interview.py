"""Tests for RAG chunking, adaptive difficulty, and full interview session lifecycle."""
from __future__ import annotations

from app.agents.coach_agent import CoachingSummary
from app.agents.evaluator_agent import AnswerEvaluationResult
from app.agents.interviewer_agent import InterviewerDecision, compute_next_difficulty
from app.rag.chunker import chunk_text
from app.schemas.interview import RoadmapItem
from app.schemas.resume import ResumeProfile


def test_chunk_text_respects_overlap():
    text = ("Paragraph one about Redis caching and persistence. " * 20) + "\n\n" + ("Paragraph two about SQL indexes. " * 20)
    chunks = chunk_text(text, chunk_size=300, overlap=50)
    assert len(chunks) > 1
    assert all(len(c) <= 350 for c in chunks)


def test_compute_next_difficulty():
    assert compute_next_difficulty("Intermediate", [4.5, 4.4], "harder") == "Advanced"
    assert compute_next_difficulty("Intermediate", [2.0, 1.8], "easier") == "Beginner"
    assert compute_next_difficulty("Intermediate", [4.8], "harder") == "Intermediate"


def test_full_interview_flow(client, monkeypatch):
    from app.services import interview_service, report_service, resume_service

    monkeypatch.setattr(resume_service, "extract_pdf_text", lambda _bytes: "Candidate Python FastAPI Redis SQL resume")
    monkeypatch.setattr(
        resume_service,
        "_parse_resume_with_llm",
        lambda _text: ResumeProfile(
            personal_info={"full_name": "Test Candidate"},
            programming_languages=["Python"],
            frameworks_technologies=["FastAPI", "Redis"],
        ),
    )

    class _StubRetriever:
        chunk_count = 0

        def retrieve(self, *_args, **_kwargs):
            return []

        def retrieve_resume_jd_chunks(self, *_args, **_kwargs):
            return []

    monkeypatch.setattr(interview_service, "get_retriever", lambda: _StubRetriever())
    monkeypatch.setattr(
        interview_service,
        "generate_next_question",
        lambda **kwargs: InterviewerDecision(
            question_text=f"Question {kwargs['sequence_number']} about FastAPI?",
            category="Technical",
            difficulty=kwargs["difficulty"],
            is_followup=kwargs["sequence_number"] > 1,
        ),
    )
    monkeypatch.setattr(
        interview_service,
        "evaluate_answer",
        lambda **_kwargs: AnswerEvaluationResult(
            technical_accuracy=4,
            completeness=4,
            clarity=5,
            depth=3,
            relevance=5,
            strengths=["Clear explanation"],
            missing_points=["Mention cache eviction"],
            feedback="Good fundamentals; expand on eviction policies.",
            recommended_next_action="continue",
        ),
    )
    monkeypatch.setattr(
        report_service,
        "generate_coaching_report",
        lambda **_kwargs: CoachingSummary(
            strengths=["Clear API explanations"],
            weaknesses=["Caching internals"],
            missing_concepts=["LRU eviction"],
            recommendations=[
                RoadmapItem(
                    weak_topic="Redis Caching",
                    priority="High",
                    action_plan="Review cache invalidation and eviction policies.",
                    recommended_resources=["Redis Docs"],
                )
            ],
        ),
    )

    reg = client.post("/api/v1/auth/register", json={"name": "Test", "email": "test@example.com", "password": "password123"})
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    up = client.post(
        "/api/v1/resume/upload",
        headers=headers,
        files={"file": ("cv.pdf", b"%PDF-1.4 test content", "application/pdf")},
    )
    resume_id = up.json()["resume"]["id"]

    start = client.post(
        "/api/v1/interview/start",
        headers=headers,
        json={
            "resume_id": resume_id,
            "job_role": "Backend Developer",
            "interview_type": "Technical",
            "difficulty": "Intermediate",
            "duration_minutes": 12,
        },
    )
    assert start.status_code == 201
    session_id = start.json()["session"]["id"]
    q1_id = start.json()["current_question"]["id"]

    ans = client.post(
        f"/api/v1/interview/{session_id}/answer",
        headers=headers,
        json={"question_id": q1_id, "answer_text": "FastAPI uses Pydantic and ASGI for async APIs."},
    )
    assert ans.status_code == 200
    assert ans.json()["next_question"] is not None

    # Duplicate submission to same question returns 409
    dup_ans = client.post(
        f"/api/v1/interview/{session_id}/answer",
        headers=headers,
        json={"question_id": q1_id, "answer_text": "Duplicate"},
    )
    assert dup_ans.status_code == 409

    # Finish early and check report
    report = client.post(f"/api/v1/interview/{session_id}/finish", headers=headers)
    assert report.status_code == 200
    assert report.json()["overall_score"] == 4.2
    assert report.json()["recommendations"][0]["weak_topic"] == "Redis Caching"

    # Analyze fit and bookmark question
    fit = client.post(
        "/api/v1/interview/analyze-fit",
        headers=headers,
        json={"resume_id": resume_id, "job_role": "Backend Developer", "job_description": "Need Python, FastAPI, Docker, SQL"},
    )
    assert fit.status_code == 200
    assert "python" in fit.json()["matched_skills"]
    assert "docker" in fit.json()["missing_skills"]

    bm = client.post(f"/api/v1/interview/{session_id}/questions/{q1_id}/bookmark", headers=headers)
    assert bm.status_code == 200
    assert bm.json()["is_bookmarked"] is True

    bm_list = client.get("/api/v1/interview/bookmarks", headers=headers)
    assert bm_list.status_code == 200
    assert len(bm_list.json()) == 1
    assert bm_list.json()[0]["question_id"] == q1_id
    assert start.json()["session"]["started_at"].endswith("Z")

    # Audio transcription endpoint (mocked Whisper client)
    from app.api import interview as interview_api

    class _StubWhisper:
        def transcribe_audio(self, **_kwargs):
            return "Redis supports RDB snapshots and AOF logs."

    monkeypatch.setattr(interview_api, "get_llm_client", lambda: _StubWhisper())
    tr = client.post(
        "/api/v1/interview/transcribe",
        headers=headers,
        files={"file": ("answer.webm", b"fake-webm-bytes", "audio/webm")},
    )
    assert tr.status_code == 200
    assert "Redis" in tr.json()["text"]

    # What-if simulator, structured roadmap, model answer, coach chat, and live jobs
    sim = client.post(
        "/api/v1/interview/simulate-fit",
        headers=headers,
        json={
            "resume_id": resume_id,
            "job_role": "Backend Developer",
            "job_description": "Need Python, FastAPI, Docker, SQL",
            "added_skills": ["docker"],
            "removed_skills": [],
        },
    )
    assert sim.status_code == 200
    assert sim.json()["delta"] > 0

    rm = client.get(f"/api/v1/roadmap/{session_id}/structured", headers=headers)
    assert rm.status_code == 200
    assert len(rm.json()["phases"]) >= 1

    from app.agents.coach_agent import ModelAnswerOutput

    monkeypatch.setattr(interview_api, "get_retriever", lambda: _StubRetriever())
    monkeypatch.setattr(
        interview_api,
        "generate_model_answer",
        lambda **_kwargs: ModelAnswerOutput(ideal_answer="Use FastAPI with dependency injection.", key_points=["ASGI", "Pydantic"]),
    )
    ma = client.post(f"/api/v1/interview/{session_id}/questions/{q1_id}/model-answer", headers=headers)
    assert ma.status_code == 200
    assert "FastAPI" in ma.json()["ideal_answer"]

    monkeypatch.setattr(interview_api, "report_persona_chat", lambda **_kwargs: "Focus on eviction policies next.")
    cc = client.post(
        f"/api/v1/interview/{session_id}/coach-chat",
        headers=headers,
        json={"persona": "coach", "message": "What should I study?", "history": []},
    )
    assert cc.status_code == 200
    assert "eviction" in cc.json()["reply"]

    from app.api import jobs as jobs_api

    monkeypatch.setattr(
        jobs_api,
        "fetch_live_jobs",
        lambda **_kwargs: [{"title": "Backend Engineer", "company": "Acme", "location": "India", "url": "https://example.com", "source": "stub", "description_snippet": "Python"}],
    )
    jb = client.get("/api/v1/jobs/live?role=Backend", headers=headers)
    assert jb.status_code == 200
    assert jb.json()[0]["title"] == "Backend Engineer"
