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

    # Dynamic JD skill extraction beyond hardcoded common skills
    from app.services.interview_service import _extract_jd_skills

    extracted = _extract_jd_skills(
        "Must know Terraform, Kafka event streaming, and Spring Security.",
        "Platform Engineer",
    )
    for expected_skill in ("terraform", "kafka", "spring security"):
        assert expected_skill in extracted

    fit = client.post(
        "/api/v1/interview/analyze-fit",
        headers=headers,
        json={
            "resume_id": resume_id,
            "job_role": "Platform Engineer",
            "job_description": "Must know Terraform, Kafka, and Spring Security.",
        },
    )
    assert fit.status_code == 200
    fit_data = fit.json()
    assert "terraform" in fit_data["missing_skills"]
    assert "kafka" in fit_data["missing_skills"]
    assert "spring security" in fit_data["missing_skills"]


def test_phase2_citations_drill_and_kb_delete(client, monkeypatch):
    import numpy as np
    from app.api import knowledge as knowledge_api
    from app.rag import retriever as retriever_mod
    from app.rag.retriever import KnowledgeRetriever, RetrievedChunk
    from app.services import interview_service, report_service, resume_service

    monkeypatch.setattr(resume_service, "extract_pdf_text", lambda _bytes: "Candidate Python FastAPI Redis SQL resume")
    monkeypatch.setattr(
        resume_service,
        "_parse_resume_with_llm",
        lambda _text: ResumeProfile(
            personal_info={"full_name": "Drill Candidate"},
            programming_languages=["Python"],
            frameworks_technologies=["FastAPI", "Redis"],
        ),
    )

    class _CitedRetriever:
        chunk_count = 2

        def retrieve(self, *_args, **_kwargs):
            return [
                RetrievedChunk(
                    text="RDB snapshots and AOF append-only logs ensure Redis durability.",
                    score=0.88,
                    metadata={"title": "Backend API & Redis Guide", "topic": "redis", "category": "technical"},
                )
            ]

        def retrieve_resume_jd_chunks(self, *_args, **_kwargs):
            return [
                RetrievedChunk(
                    text="Built FastAPI caching layer using Redis.",
                    score=0.72,
                    metadata={"title": "Candidate Resume", "topic": "session-context", "category": "candidate"},
                )
            ]

    seen_focus_topics: list[str | None] = []

    def _fake_q(**kwargs):
        seen_focus_topics.append(kwargs.get("focus_topic"))
        return InterviewerDecision(
            question_text=f"Drill Q{kwargs['sequence_number']} on {kwargs.get('focus_topic') or 'general'}?",
            category="Technical",
            difficulty=kwargs["difficulty"],
            is_followup=False,
        )

    monkeypatch.setattr(interview_service, "get_retriever", lambda: _CitedRetriever())
    monkeypatch.setattr(interview_service, "generate_next_question", _fake_q)
    monkeypatch.setattr(
        interview_service,
        "evaluate_answer",
        lambda **_kwargs: AnswerEvaluationResult(
            technical_accuracy=4,
            completeness=3,
            clarity=4,
            depth=4,
            relevance=5,
            strengths=["Correct persistence basics"],
            missing_points=["fsync tradeoffs"],
            feedback="Solid overview of RDB and AOF.",
            recommended_next_action="continue",
        ),
    )
    monkeypatch.setattr(
        report_service,
        "generate_coaching_report",
        lambda **_kwargs: CoachingSummary(
            strengths=["Persistence fundamentals"],
            weaknesses=["fsync tuning"],
            missing_concepts=["AOF rewrite"],
            recommendations=[
                RoadmapItem(
                    weak_topic="Redis Persistence",
                    priority="High",
                    action_plan="Compare RDB vs AOF fsync policies.",
                    recommended_resources=["Redis Docs"],
                )
            ],
        ),
    )

    reg = client.post("/api/v1/auth/register", json={"name": "Drill User", "email": "drill@example.com", "password": "password123"})
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    up = client.post(
        "/api/v1/resume/upload",
        headers=headers,
        files={"file": ("cv.pdf", b"%PDF-1.4 drill", "application/pdf")},
    )
    resume_id = up.json()["resume"]["id"]

    # Focused 3-question mini-drill session
    start = client.post(
        "/api/v1/interview/start",
        headers=headers,
        json={
            "resume_id": resume_id,
            "job_role": "Backend Developer",
            "interview_type": "Technical",
            "difficulty": "Intermediate",
            "duration_minutes": 12,
            "target_questions": 3,
            "focus_topic": "Redis Persistence",
        },
    )
    assert start.status_code == 201
    assert start.json()["session"]["target_questions"] == 3
    assert start.json()["session"]["focus_topic"] == "Redis Persistence"
    assert seen_focus_topics[0] == "Redis Persistence"

    sid = start.json()["session"]["id"]
    qid = start.json()["current_question"]["id"]
    ans = client.post(
        f"/api/v1/interview/{sid}/answer",
        headers=headers,
        json={"question_id": qid, "answer_text": "Redis writes RDB snapshots and AOF logs."},
    )
    assert ans.status_code == 200

    fin = client.post(f"/api/v1/interview/{sid}/finish", headers=headers)
    assert fin.status_code == 200
    rep = fin.json()
    assert rep["resume_id"] == resume_id
    assert rep["focus_topic"] == "Redis Persistence"
    assert rep["turns"][0]["evaluation"]["rag_sources"] == ["Backend API & Redis Guide", "Candidate Resume"]

    # Knowledge upload + delete + FAISS rebuild with temp KB dir and stub embedder
    class _StubEmbedder:
        def embed_texts(self, texts):
            return np.ones((len(texts), 4), dtype=np.float32)

    temp_retriever = KnowledgeRetriever()
    monkeypatch.setattr(retriever_mod, "get_embedder", lambda: _StubEmbedder())
    monkeypatch.setattr(knowledge_api, "get_retriever", lambda: temp_retriever)

    kb_up = client.post(
        "/api/v1/knowledge/upload",
        headers=headers,
        files={"file": ("custom_redis.md", b"# Custom Guide\nRDB and AOF persistence notes.", "text/markdown")},
        data={"category": "technical", "topic": "redis-custom"},
    )
    assert kb_up.status_code == 201
    assert kb_up.json()["total_chunks"] >= 1

    kb_list = client.get("/api/v1/knowledge/list", headers=headers)
    assert kb_list.status_code == 200
    assert len(kb_list.json()) == 1
    doc_id = kb_list.json()[0]["id"]

    kb_del = client.delete(f"/api/v1/knowledge/{doc_id}", headers=headers)
    assert kb_del.status_code == 200
    assert kb_del.json()["status"] == "deleted"
    assert kb_del.json()["total_chunks"] == 0

    kb_list_after = client.get("/api/v1/knowledge/list", headers=headers)
    assert kb_list_after.status_code == 200
    assert kb_list_after.json() == []
