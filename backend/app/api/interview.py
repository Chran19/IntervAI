"""Interview lifecycle, reporting, and roadmap endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.llm.llm_client import LLMServiceError, get_llm_client
from app.models.entities import InterviewSession, User
from app.agents.coach_agent import generate_model_answer, report_persona_chat
from app.rag.retriever import get_retriever
from app.schemas.interview import (
    AnswerSubmitRequest,
    AnswerSubmitResponse,
    BookmarkedQuestionOut,
    CoachChatRequest,
    CoachChatResponse,
    FitAnalysisRequest,
    FitAnalysisResponse,
    InterviewHistoryItem,
    InterviewReportOut,
    InterviewSessionDetailResponse,
    InterviewSessionOut,
    InterviewStartRequest,
    InterviewStartResponse,
    ModelAnswerResponse,
    QuestionOut,
    QuestionWithAnswerOut,
    RoadmapItem,
    SimulateFitRequest,
    SimulateFitResponse,
)
from app.services.interview_service import (
    abandon_session,
    analyze_resume_jd_fit,
    get_user_session_or_404,
    list_bookmarked_questions,
    simulate_whatif_fit,
    start_interview_session,
    submit_answer_and_advance,
    toggle_question_bookmark,
)
from app.services.report_service import finalize_and_generate_report, get_session_report_or_404
from app.services.roadmap_service import build_structured_roadmap

router = APIRouter(tags=["interview"])


@router.post("/interview/transcribe")
def transcribe_answer_audio(
    file: UploadFile = File(...),
    _current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    audio_bytes = file.file.read()
    if not audio_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Audio recording is empty.")
    if len(audio_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Audio file exceeds 10 MB limit.")

    try:
        text = get_llm_client().transcribe_audio(
            audio_bytes=audio_bytes,
            filename=file.filename or "answer.webm",
            content_type=file.content_type or "audio/webm",
        )
        return {"text": text}
    except LLMServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@router.post("/interview/analyze-fit", response_model=FitAnalysisResponse)
def analyze_fit(
    payload: FitAnalysisRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FitAnalysisResponse:
    result = analyze_resume_jd_fit(
        db=db,
        user=current_user,
        resume_id=payload.resume_id,
        job_role=payload.job_role,
        job_description=payload.job_description,
    )
    return FitAnalysisResponse(**result)


@router.post("/interview/simulate-fit", response_model=SimulateFitResponse)
def simulate_fit(
    payload: SimulateFitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SimulateFitResponse:
    result = simulate_whatif_fit(
        db=db,
        user=current_user,
        resume_id=payload.resume_id,
        job_role=payload.job_role,
        job_description=payload.job_description,
        added_skills=payload.added_skills,
        removed_skills=payload.removed_skills,
    )
    return SimulateFitResponse(**result)


@router.post("/interview/start", response_model=InterviewStartResponse, status_code=status.HTTP_201_CREATED)
def start_interview(
    payload: InterviewStartRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterviewStartResponse:
    session, question = start_interview_session(db, current_user, payload)
    return InterviewStartResponse(
        session=InterviewSessionOut.model_validate(session),
        current_question=QuestionOut.model_validate(question),
    )


@router.get("/interview/history", response_model=list[InterviewHistoryItem])
def interview_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[InterviewHistoryItem]:
    sessions = (
        db.query(InterviewSession)
        .filter(InterviewSession.user_id == current_user.id)
        .order_by(InterviewSession.started_at.desc())
        .all()
    )
    return [
        InterviewHistoryItem(
            id=s.id,
            job_role=s.job_role,
            interview_type=s.interview_type,
            difficulty=s.difficulty,
            status=s.status,
            overall_score=s.report.overall_score if s.report else None,
            started_at=s.started_at,
            completed_at=s.completed_at,
        )
        for s in sessions
    ]


@router.get("/interview/bookmarks", response_model=list[BookmarkedQuestionOut])
def get_bookmarks(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[BookmarkedQuestionOut]:
    rows = list_bookmarked_questions(db, current_user)
    return [BookmarkedQuestionOut(**row) for row in rows]


@router.get("/interview/{session_id}", response_model=InterviewSessionDetailResponse)
def get_interview_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterviewSessionDetailResponse:
    session = get_user_session_or_404(db, current_user.id, session_id)
    turns = [
        QuestionWithAnswerOut(question=q, answer=q.answer)
        for q in session.questions
    ]
    unanswered = next((q for q in session.questions if q.answer is None), None)
    return InterviewSessionDetailResponse(
        session=InterviewSessionOut.model_validate(session),
        turns=turns,
        current_question=QuestionOut.model_validate(unanswered) if unanswered else None,
    )


@router.get("/interview/{session_id}/question", response_model=QuestionOut | None)
def get_current_question(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QuestionOut | None:
    session = get_user_session_or_404(db, current_user.id, session_id)
    unanswered = next((q for q in session.questions if q.answer is None), None)
    return QuestionOut.model_validate(unanswered) if unanswered else None


@router.post("/interview/{session_id}/answer", response_model=AnswerSubmitResponse)
def submit_answer(
    session_id: int,
    payload: AnswerSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnswerSubmitResponse:
    result = submit_answer_and_advance(
        db=db,
        user=current_user,
        session_id=session_id,
        question_id=payload.question_id,
        answer_text=payload.answer_text,
    )
    next_q = result["next_question"]
    return AnswerSubmitResponse(
        status=result["status"],
        progress=result["progress"],
        next_question=QuestionOut.model_validate(next_q) if next_q else None,
        ready_to_finish=result["ready_to_finish"],
    )


@router.post("/interview/{session_id}/finish", response_model=InterviewReportOut)
def finish_interview(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterviewReportOut:
    return finalize_and_generate_report(db, current_user, session_id)


@router.post("/interview/{session_id}/abandon", response_model=InterviewSessionOut)
def abandon_interview(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterviewSessionOut:
    session = abandon_session(db, current_user, session_id)
    return InterviewSessionOut.model_validate(session)


@router.post("/interview/{session_id}/questions/{question_id}/bookmark", response_model=QuestionOut)
def bookmark_question(
    session_id: int,
    question_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QuestionOut:
    q = toggle_question_bookmark(db, current_user, session_id, question_id)
    return QuestionOut.model_validate(q)


@router.get("/interview/{session_id}/report", response_model=InterviewReportOut)
def get_interview_report(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterviewReportOut:
    return get_session_report_or_404(db, current_user, session_id)


@router.get("/roadmap/{session_id}", response_model=list[RoadmapItem])
def get_roadmap(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[RoadmapItem]:
    report = get_session_report_or_404(db, current_user, session_id)
    return report.recommendations


@router.get("/roadmap/{session_id}/structured")
def get_structured_roadmap(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    report = get_session_report_or_404(db, current_user, session_id)
    weak_topics = [r.weak_topic for r in report.recommendations] + report.weaknesses
    phases = build_structured_roadmap(report.missing_concepts, weak_topics)
    return {"session_id": session_id, "phases": phases}


@router.post("/interview/{session_id}/questions/{question_id}/model-answer", response_model=ModelAnswerResponse)
def get_model_answer(
    session_id: int,
    question_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ModelAnswerResponse:
    session = get_user_session_or_404(db, current_user.id, session_id)
    question = next((q for q in session.questions if q.id == question_id), None)
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found in session.")
    chunks = get_retriever().retrieve(f"{session.job_role} {question.question_text}")
    rag_context = "\n\n".join(c.text for c in chunks) if chunks else "General engineering interview standards."
    try:
        out = generate_model_answer(
            job_role=session.job_role,
            question_text=question.question_text,
            category=question.category,
            rag_context=rag_context,
        )
        return ModelAnswerResponse(
            question_id=question.id,
            ideal_answer=out.ideal_answer,
            key_points=out.key_points,
        )
    except LLMServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@router.post("/interview/{session_id}/coach-chat", response_model=CoachChatResponse)
def post_interview_coach_chat(
    session_id: int,
    payload: CoachChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CoachChatResponse:
    session = get_user_session_or_404(db, current_user.id, session_id)
    report = get_session_report_or_404(db, current_user, session_id)
    try:
        reply = report_persona_chat(
            persona=payload.persona,
            job_role=session.job_role,
            overall_score=report.overall_score,
            strengths=report.strengths,
            weaknesses=report.weaknesses,
            missing_concepts=report.missing_concepts,
            message=payload.message,
            history=[m.model_dump() for m in payload.history],
        )
        return CoachChatResponse(persona=payload.persona, reply=reply)
    except LLMServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
