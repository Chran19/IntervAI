"""Report aggregation and Coach Agent roadmap synthesis."""
from __future__ import annotations

from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.agents.coach_agent import generate_coaching_report
from app.llm.llm_client import LLMServiceError
from app.models.entities import InterviewReport, InterviewSession, User
from app.schemas.interview import EvaluationOut, InterviewReportOut, RoadmapItem, TurnReviewOut
from app.services.interview_service import get_user_session_or_404


def finalize_and_generate_report(db: Session, user: User, session_id: int) -> InterviewReportOut:
    """Complete an interview session, invoke Coach Agent, and persist final report."""
    session = get_user_session_or_404(db, user.id, session_id)

    if session.report is not None:
        return build_report_response(session, session.report)

    evaluated_turns = []
    totals = {
        "technical_accuracy": 0,
        "completeness": 0,
        "clarity": 0,
        "depth": 0,
        "relevance": 0,
    }
    count = 0

    for q in session.questions:
        if q.answer and q.answer.evaluation:
            ev = q.answer.evaluation
            count += 1
            totals["technical_accuracy"] += ev.technical_accuracy
            totals["completeness"] += ev.completeness
            totals["clarity"] += ev.clarity
            totals["depth"] += ev.depth
            totals["relevance"] += ev.relevance
            evaluated_turns.append(
                {
                    "question": q.question_text,
                    "category": q.category,
                    "difficulty": q.difficulty,
                    "answer": q.answer.answer_text[:600],
                    "scores": {
                        "technical_accuracy": ev.technical_accuracy,
                        "completeness": ev.completeness,
                        "clarity": ev.clarity,
                        "depth": ev.depth,
                        "relevance": ev.relevance,
                    },
                    "strengths": ev.strengths,
                    "missing_points": ev.missing_points,
                    "feedback": ev.feedback,
                }
            )

    if count == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Submit at least one answer before finishing the interview.",
        )

    competency_data = {dim: round(val / count, 2) for dim, val in totals.items()}
    overall_score = round(sum(competency_data.values()) / len(competency_data), 2)

    try:
        coaching = generate_coaching_report(
            job_role=session.job_role,
            interview_type=session.interview_type,
            overall_score=overall_score,
            competency_data=competency_data,
            evaluated_turns=evaluated_turns,
        )
    except LLMServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    report = InterviewReport(
        session_id=session.id,
        overall_score=overall_score,
        competency_data=competency_data,
        strengths=coaching.strengths,
        weaknesses=coaching.weaknesses,
        missing_concepts=coaching.missing_concepts,
        recommendations=[item.model_dump() for item in coaching.recommendations],
    )
    session.status = "completed"
    session.completed_at = datetime.now(timezone.utc)
    db.add(report)
    db.commit()
    db.refresh(session)
    db.refresh(report)
    return build_report_response(session, report)


def get_session_report_or_404(db: Session, user: User, session_id: int) -> InterviewReportOut:
    session = get_user_session_or_404(db, user.id, session_id)
    if session.report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Interview report has not been generated yet. Finish the interview first.",
        )
    return build_report_response(session, session.report)


def build_report_response(session: InterviewSession, report: InterviewReport) -> InterviewReportOut:
    turns = []
    for q in session.questions:
        ans = q.answer
        ev = ans.evaluation if ans else None
        turns.append(
            TurnReviewOut(
                question=q,
                answer=ans,
                evaluation=EvaluationOut.model_validate(ev) if ev else None,
            )
        )

    return InterviewReportOut(
        id=report.id,
        session_id=report.session_id,
        resume_id=session.resume_id,
        job_role=session.job_role,
        interview_type=session.interview_type,
        focus_topic=session.focus_topic,
        overall_score=report.overall_score,
        competency_data=report.competency_data,
        strengths=report.strengths,
        weaknesses=report.weaknesses,
        missing_concepts=report.missing_concepts,
        recommendations=[RoadmapItem.model_validate(r) for r in report.recommendations],
        generated_at=report.generated_at,
        turns=turns,
    )
