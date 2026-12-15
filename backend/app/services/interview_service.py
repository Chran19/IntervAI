"""Interview session orchestration: start, answer evaluation, adaptive next question, completion."""
from __future__ import annotations

import re
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.agents.evaluator_agent import evaluate_answer
from app.agents.interviewer_agent import compute_next_difficulty, generate_next_question
from app.llm.llm_client import LLMServiceError
from app.models.entities import (
    Evaluation,
    InterviewAnswer,
    InterviewQuestion,
    InterviewSession,
    User,
)
from app.rag.retriever import get_retriever
from app.schemas.interview import InterviewStartRequest
from app.services.resume_service import get_user_resume_or_404


def _target_questions_for_duration(duration_minutes: int) -> int:
    return max(3, min(10, round(duration_minutes / 4)))


def _category_for_interview_type(interview_type: str) -> str | None:
    mapping = {
        "Technical": "technical",
        "Project-based": "technical",
        "Behavioral": "behavioral",
        "HR": "behavioral",
    }
    return mapping.get(interview_type)


def get_user_session_or_404(db: Session, user_id: int, session_id: int) -> InterviewSession:
    session = (
        db.query(InterviewSession)
        .filter(InterviewSession.id == session_id, InterviewSession.user_id == user_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Interview session not found.")
    return session


def start_interview_session(
    db: Session,
    user: User,
    payload: InterviewStartRequest,
) -> tuple[InterviewSession, InterviewQuestion]:
    resume = get_user_resume_or_404(db, user.id, payload.resume_id)
    target_questions = payload.target_questions or _target_questions_for_duration(payload.duration_minutes)
    focus_topic = payload.focus_topic.strip() if payload.focus_topic and payload.focus_topic.strip() else None

    snapshot = {
        "resume_id": resume.id,
        "version": resume.version,
        "file_name": resume.file_name,
        "parsed_profile": resume.parsed_profile,
    }

    retriever = get_retriever()
    skills_summary = ", ".join(
        resume.parsed_profile.get("technical_skills", [])[:8]
        + resume.parsed_profile.get("programming_languages", [])[:6]
    )
    rag_query = (
        f"{payload.job_role} {payload.interview_type} {focus_topic or ''} "
        f"{skills_summary} {(payload.job_description or '')[:400]}"
    )
    rag_chunks = retriever.retrieve(
        rag_query,
        category=_category_for_interview_type(payload.interview_type),
    )
    resume_jd_chunks = retriever.retrieve_resume_jd_chunks(
        rag_query,
        resume_text=resume.extracted_text,
        job_description=payload.job_description,
    )
    combined_chunks = rag_chunks + resume_jd_chunks

    try:
        first_q = generate_next_question(
            resume_profile=resume.parsed_profile,
            job_role=payload.job_role,
            job_description=payload.job_description,
            interview_type=payload.interview_type,
            difficulty=payload.difficulty,
            sequence_number=1,
            target_questions=target_questions,
            previous_turns=[],
            rag_chunks=combined_chunks,
            focus_topic=focus_topic,
        )
    except LLMServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    session = InterviewSession(
        user_id=user.id,
        resume_id=resume.id,
        resume_snapshot=snapshot,
        job_role=payload.job_role.strip(),
        job_description=payload.job_description.strip() if payload.job_description else None,
        interview_type=payload.interview_type,
        difficulty=payload.difficulty,
        focus_topic=focus_topic,
        duration_minutes=payload.duration_minutes,
        target_questions=target_questions,
        current_question_number=1,
        status="in_progress",
    )
    db.add(session)
    db.flush()

    question = InterviewQuestion(
        session_id=session.id,
        question_text=first_q.question_text,
        category=first_q.category,
        difficulty=first_q.difficulty,
        sequence_number=1,
        is_followup=False,
    )
    db.add(question)
    db.commit()
    db.refresh(session)
    db.refresh(question)
    return session, question


def submit_answer_and_advance(
    db: Session,
    user: User,
    session_id: int,
    question_id: int,
    answer_text: str,
) -> dict:
    session = get_user_session_or_404(db, user.id, session_id)
    if session.status != "in_progress":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Interview session is already {session.status}.",
        )

    cleaned_answer = answer_text.strip()
    if not cleaned_answer:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide a non-empty answer.",
        )

    question = (
        db.query(InterviewQuestion)
        .filter(InterviewQuestion.id == question_id, InterviewQuestion.session_id == session.id)
        .first()
    )
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found in this session.")

    if question.answer is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An answer has already been submitted for this question.",
        )

    answer = InterviewAnswer(
        question_id=question.id,
        session_id=session.id,
        answer_text=cleaned_answer,
    )
    db.add(answer)
    db.flush()

    retriever = get_retriever()
    eval_kb_chunks = retriever.retrieve(
        f"{session.job_role} {session.focus_topic or ''} {question.question_text} {cleaned_answer[:350]}",
    )
    resume_text = session.resume.extracted_text if session.resume else None
    eval_resume_chunks = retriever.retrieve_resume_jd_chunks(
        f"{question.question_text} {cleaned_answer[:200]}",
        resume_text=resume_text,
        job_description=session.job_description,
        top_k=1,
    )
    eval_chunks = eval_kb_chunks + eval_resume_chunks
    rag_sources = list(
        dict.fromkeys(
            str(c.metadata.get("title") or "Reference Guide")
            for c in eval_chunks
            if c.metadata.get("title")
        )
    )

    try:
        eval_result = evaluate_answer(
            job_role=session.job_role,
            interview_type=session.interview_type,
            difficulty=question.difficulty,
            question_text=question.question_text,
            answer_text=cleaned_answer,
            rag_chunks=eval_chunks,
        )
    except LLMServiceError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    evaluation = Evaluation(
        answer_id=answer.id,
        technical_accuracy=eval_result.technical_accuracy,
        completeness=eval_result.completeness,
        clarity=eval_result.clarity,
        depth=eval_result.depth,
        relevance=eval_result.relevance,
        missing_points=eval_result.missing_points,
        strengths=eval_result.strengths,
        feedback=eval_result.feedback,
        rag_sources=rag_sources,
        recommended_next_action=eval_result.recommended_next_action,
    )
    db.add(evaluation)

    answered_count = len(session.questions)
    if answered_count >= session.target_questions:
        db.commit()
        return {
            "status": "answered",
            "progress": f"{answered_count}/{session.target_questions}",
            "next_question": None,
            "ready_to_finish": True,
        }

    # Build turn history & adaptive difficulty from multi-turn scores
    previous_turns = []
    recent_scores: list[float] = []
    for q in session.questions:
        ans_text = cleaned_answer if q.id == question.id else (q.answer.answer_text if q.answer else "")
        ev = evaluation if q.id == question.id else (q.answer.evaluation if q.answer else None)
        if ev is not None:
            dim_avg = (ev.technical_accuracy + ev.completeness + ev.clarity + ev.depth + ev.relevance) / 5.0
            recent_scores.append(dim_avg)
        previous_turns.append(
            {
                "question_text": q.question_text,
                "answer_text": ans_text[:500],
                "category": q.category,
                "difficulty": q.difficulty,
            }
        )

    next_difficulty = compute_next_difficulty(
        session.difficulty,
        recent_scores,
        eval_result.recommended_next_action,
    )
    session.difficulty = next_difficulty
    next_seq = answered_count + 1
    session.current_question_number = next_seq

    resume_profile = session.resume_snapshot.get("parsed_profile", {})
    next_rag_chunks = retriever.retrieve(
        f"{session.job_role} {session.interview_type} {session.focus_topic or ''} {next_difficulty} {' '.join(eval_result.missing_points[:3])}",
        category=_category_for_interview_type(session.interview_type),
    )
    resume_jd_chunks = retriever.retrieve_resume_jd_chunks(
        f"{session.job_role} {session.focus_topic or ''} {' '.join(eval_result.missing_points[:3])}",
        resume_text=resume_text,
        job_description=session.job_description,
    )

    try:
        next_q_decision = generate_next_question(
            resume_profile=resume_profile,
            job_role=session.job_role,
            job_description=session.job_description,
            interview_type=session.interview_type,
            difficulty=next_difficulty,
            sequence_number=next_seq,
            target_questions=session.target_questions,
            previous_turns=previous_turns,
            rag_chunks=next_rag_chunks + resume_jd_chunks,
            last_evaluation={
                "recommended_next_action": eval_result.recommended_next_action,
                "missing_points": eval_result.missing_points,
                "average_score": round(recent_scores[-1], 2) if recent_scores else 3.0,
            },
            focus_topic=session.focus_topic,
        )
    except LLMServiceError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    next_question = InterviewQuestion(
        session_id=session.id,
        question_text=next_q_decision.question_text,
        category=next_q_decision.category,
        difficulty=next_q_decision.difficulty,
        sequence_number=next_seq,
        is_followup=next_q_decision.is_followup,
    )
    db.add(next_question)
    db.commit()
    db.refresh(next_question)

    return {
        "status": "answered",
        "progress": f"{answered_count}/{session.target_questions}",
        "next_question": next_question,
        "ready_to_finish": False,
    }


def abandon_session(db: Session, user: User, session_id: int) -> InterviewSession:
    session = get_user_session_or_404(db, user.id, session_id)
    if session.status == "completed":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Completed interviews cannot be abandoned.")
    session.status = "abandoned"
    session.completed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(session)
    return session


_COMMON_SKILLS = [
    "python", "java", "javascript", "typescript", "c++", "c#", "go", "rust", "kotlin", "swift",
    "sql", "postgresql", "mysql", "sqlite", "mongodb", "redis", "elasticsearch", "dynamodb",
    "fastapi", "django", "flask", "spring boot", "spring security", "express", "nest.js",
    "react", "next.js", "vue", "angular", "node.js", "tailwind", "html", "css",
    "docker", "kubernetes", "terraform", "ansible", "aws", "azure", "gcp", "nginx", "linux",
    "git", "ci/cd", "github actions", "jenkins", "kafka", "rabbitmq", "celery", "grpc",
    "rest", "graphql", "microservices", "system design", "oauth", "jwt",
    "machine learning", "deep learning", "pytorch", "tensorflow", "scikit-learn", "xgboost",
    "pandas", "numpy", "nlp", "rag", "faiss", "langchain", "langgraph", "llm", "hugging face",
]

_ROLE_DEFAULT_SKILLS: dict[str, list[str]] = {
    "backend": ["python", "java", "sql", "rest", "redis", "docker", "system design", "git"],
    "frontend": ["javascript", "typescript", "react", "next.js", "html", "css", "git", "rest"],
    "full stack": ["javascript", "typescript", "react", "node.js", "python", "sql", "rest", "docker"],
    "ml": ["python", "machine learning", "deep learning", "pytorch", "scikit-learn", "pandas", "sql", "rag"],
    "data": ["python", "sql", "pandas", "numpy", "machine learning", "scikit-learn"],
}


def _extract_jd_skills(job_description: str, job_role: str) -> list[str]:
    jd_lower = job_description.lower()
    extracted: list[str] = []
    if jd_lower.strip():
        for skill in _COMMON_SKILLS:
            if re.search(rf"(?<![a-z0-9]){re.escape(skill)}(?![a-z0-9])", jd_lower):
                extracted.append(skill)
        extra_tokens = re.findall(r"\b(?:[A-Z]{2,6}|[A-Z][a-z]+(?:\.js|DB|AI|ML))\b", job_description)
        stopwords = {"AND", "THE", "FOR", "WITH", "YOU", "OUR", "ARE", "THIS", "THAT", "WILL", "SDLC"}
        for tok in extra_tokens:
            norm = tok.lower()
            if norm not in stopwords and norm not in extracted:
                if norm in _COMMON_SKILLS or tok.endswith((".js", "DB", "AI", "ML")):
                    extracted.append(norm)

    if not extracted:
        role_lower = job_role.lower()
        for key, defaults in _ROLE_DEFAULT_SKILLS.items():
            if key in role_lower:
                return list(defaults)
        return ["python", "sql", "git", "rest", "system design"]
    return extracted


def analyze_resume_jd_fit(db: Session, user: User, resume_id: int, job_role: str, job_description: str | None) -> dict:
    """Compare a user's saved structured resume against target role & optional JD."""
    resume = get_user_resume_or_404(db, user.id, resume_id)
    profile = resume.parsed_profile or {}
    candidate_tokens = {
        str(s).strip().lower()
        for key in ("technical_skills", "programming_languages", "frameworks_technologies")
        for s in (profile.get(key) or [])
        if str(s).strip()
    }
    for proj in profile.get("projects") or []:
        for tech in proj.get("technologies") or []:
            if str(tech).strip():
                candidate_tokens.add(str(tech).strip().lower())

    target_skills = _extract_jd_skills(job_description or "", job_role)

    matched = [s for s in target_skills if any(s in cand or cand in s for cand in candidate_tokens)]
    missing = [s for s in target_skills if s not in matched]
    match_pct = int(round((len(matched) / max(len(target_skills), 1)) * 100))

    focus = []
    if missing:
        focus.append(f"Probe foundational gaps in {', '.join(missing[:3])}")
    if profile.get("projects"):
        focus.append("Deep-dive into architecture decisions of your listed projects")
    if matched:
        focus.append(f"Verify practical depth in {', '.join(matched[:3])}")

    return {
        "job_role": job_role,
        "match_percentage": match_pct,
        "matched_skills": matched,
        "missing_skills": missing,
        "recommended_focus": focus,
    }


def simulate_whatif_fit(
    db: Session,
    user: User,
    resume_id: int,
    job_role: str,
    job_description: str | None,
    added_skills: list[str],
    removed_skills: list[str],
) -> dict:
    """What-if simulation adapted from CareerTwin: preview match_percentage after adding/removing skills."""
    baseline = analyze_resume_jd_fit(db, user, resume_id, job_role, job_description)
    all_target = baseline["matched_skills"] + baseline["missing_skills"]

    removed_norm = {s.strip().lower() for s in removed_skills if s.strip()}
    added_norm = {s.strip().lower() for s in added_skills if s.strip()}

    simulated_matched = [
        s for s in baseline["matched_skills"] if s.lower() not in removed_norm
    ]
    for skill in all_target:
        if skill not in simulated_matched and any(a in skill or skill in a for a in added_norm):
            simulated_matched.append(skill)

    simulated_missing = [s for s in all_target if s not in simulated_matched]
    score_after = int(round((len(simulated_matched) / max(len(all_target), 1)) * 100))

    return {
        "score_before": baseline["match_percentage"],
        "score_after": score_after,
        "delta": score_after - baseline["match_percentage"],
        "matched_skills": simulated_matched,
        "missing_skills": simulated_missing,
    }


def toggle_question_bookmark(db: Session, user: User, session_id: int, question_id: int) -> InterviewQuestion:
    session = get_user_session_or_404(db, user.id, session_id)
    question = (
        db.query(InterviewQuestion)
        .filter(InterviewQuestion.id == question_id, InterviewQuestion.session_id == session.id)
        .first()
    )
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found.")
    question.is_bookmarked = not question.is_bookmarked
    db.commit()
    db.refresh(question)
    return question


def list_bookmarked_questions(db: Session, user: User) -> list[dict]:
    rows = (
        db.query(InterviewQuestion, InterviewSession)
        .join(InterviewSession, InterviewQuestion.session_id == InterviewSession.id)
        .filter(
            InterviewSession.user_id == user.id,
            InterviewQuestion.is_bookmarked.is_(True),
        )
        .order_by(InterviewQuestion.created_at.desc())
        .all()
    )
    results: list[dict] = []
    for question, session in rows:
        ans = question.answer
        ev = ans.evaluation if ans else None
        results.append(
            {
                "question_id": question.id,
                "session_id": session.id,
                "job_role": session.job_role,
                "interview_type": session.interview_type,
                "category": question.category,
                "difficulty": question.difficulty,
                "question_text": question.question_text,
                "answer_text": ans.answer_text if ans else None,
                "feedback": ev.feedback if ev else None,
                "created_at": question.created_at,
            }
        )
    return results
