"""Interview session, evaluation, and report schemas."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Annotated, Literal

from pydantic import BaseModel, Field, PlainSerializer


def _serialize_utc(dt: datetime) -> str:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


UtcDatetime = Annotated[datetime, PlainSerializer(_serialize_utc, return_type=str)]

InterviewType = Literal["Technical", "HR", "Behavioral", "Project-based"]
DifficultyLevel = Literal["Beginner", "Intermediate", "Advanced"]
SessionStatus = Literal["created", "in_progress", "completed", "abandoned"]


class InterviewStartRequest(BaseModel):
    resume_id: int
    job_role: str = Field(min_length=2, max_length=150)
    job_description: str | None = Field(default=None, max_length=8000)
    interview_type: InterviewType = "Technical"
    difficulty: DifficultyLevel = "Intermediate"
    duration_minutes: int = Field(default=20, ge=5, le=90)
    target_questions: int | None = Field(default=None, ge=2, le=10)
    focus_topic: str | None = Field(default=None, max_length=255)


class QuestionOut(BaseModel):
    id: int
    question_text: str
    category: str
    difficulty: str
    sequence_number: int
    is_followup: bool
    is_bookmarked: bool = False
    created_at: UtcDatetime

    model_config = {"from_attributes": True}


class FitAnalysisRequest(BaseModel):
    resume_id: int
    job_role: str = Field(min_length=2, max_length=150)
    job_description: str | None = Field(default=None, max_length=8000)


class FitAnalysisResponse(BaseModel):
    job_role: str
    match_percentage: int = Field(ge=0, le=100)
    matched_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    recommended_focus: list[str] = Field(default_factory=list)


class SimulateFitRequest(BaseModel):
    resume_id: int
    job_role: str = Field(min_length=2, max_length=150)
    job_description: str | None = Field(default=None, max_length=8000)
    added_skills: list[str] = Field(default_factory=list)
    removed_skills: list[str] = Field(default_factory=list)


class SimulateFitResponse(BaseModel):
    score_before: int
    score_after: int
    delta: int
    matched_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)


class ModelAnswerResponse(BaseModel):
    question_id: int
    ideal_answer: str
    key_points: list[str] = Field(default_factory=list)


class CoachChatMessage(BaseModel):
    speaker: Literal["user", "assistant"]
    message: str


class CoachChatRequest(BaseModel):
    persona: Literal["coach", "hiring_manager"] = "coach"
    message: str = Field(min_length=1, max_length=3000)
    history: list[CoachChatMessage] = Field(default_factory=list)


class CoachChatResponse(BaseModel):
    persona: str
    reply: str


class AnswerOut(BaseModel):
    id: int
    question_id: int
    answer_text: str
    submitted_at: datetime

    model_config = {"from_attributes": True}


class EvaluationOut(BaseModel):
    technical_accuracy: int = Field(ge=1, le=5)
    completeness: int = Field(ge=1, le=5)
    clarity: int = Field(ge=1, le=5)
    depth: int = Field(ge=1, le=5)
    relevance: int = Field(ge=1, le=5)
    missing_points: list[str] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    feedback: str
    rag_sources: list[str] = Field(default_factory=list)
    recommended_next_action: str = "continue"

    model_config = {"from_attributes": True}


class QuestionWithAnswerOut(BaseModel):
    question: QuestionOut
    answer: AnswerOut | None = None


class InterviewSessionOut(BaseModel):
    id: int
    resume_id: int | None
    job_role: str
    job_description: str | None
    interview_type: str
    difficulty: str
    focus_topic: str | None = None
    duration_minutes: int
    target_questions: int
    current_question_number: int
    status: str
    started_at: UtcDatetime
    completed_at: UtcDatetime | None

    model_config = {"from_attributes": True}


class InterviewStartResponse(BaseModel):
    session: InterviewSessionOut
    current_question: QuestionOut


class InterviewSessionDetailResponse(BaseModel):
    session: InterviewSessionOut
    turns: list[QuestionWithAnswerOut]
    current_question: QuestionOut | None = None


class AnswerSubmitRequest(BaseModel):
    question_id: int
    answer_text: str = Field(min_length=1, max_length=10000)


class AnswerSubmitResponse(BaseModel):
    status: str
    progress: str
    next_question: QuestionOut | None = None
    ready_to_finish: bool = False


class RoadmapItem(BaseModel):
    weak_topic: str
    priority: Literal["High", "Medium", "Low"]
    action_plan: str
    recommended_resources: list[str] = Field(default_factory=list)


class TurnReviewOut(BaseModel):
    question: QuestionOut
    answer: AnswerOut | None = None
    evaluation: EvaluationOut | None = None


class InterviewReportOut(BaseModel):
    id: int
    session_id: int
    resume_id: int | None = None
    job_role: str = ""
    interview_type: str = "Technical"
    focus_topic: str | None = None
    overall_score: float
    competency_data: dict[str, float]
    strengths: list[str]
    weaknesses: list[str]
    missing_concepts: list[str]
    recommendations: list[RoadmapItem]
    generated_at: datetime
    turns: list[TurnReviewOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class InterviewHistoryItem(BaseModel):
    id: int
    job_role: str
    interview_type: str
    difficulty: str
    status: str
    overall_score: float | None = None
    started_at: UtcDatetime
    completed_at: UtcDatetime | None = None


class BookmarkedQuestionOut(BaseModel):
    question_id: int
    session_id: int
    job_role: str
    interview_type: str
    category: str
    difficulty: str
    question_text: str
    answer_text: str | None = None
    feedback: str | None = None
    created_at: UtcDatetime
