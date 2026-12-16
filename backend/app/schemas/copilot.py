"""Pydantic schemas for the Action-Oriented Workspace Copilot Agent."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

from app.schemas.interview import UtcDatetime


class CopilotChatTurn(BaseModel):
    speaker: Literal["user", "assistant"]
    message: str


class CopilotCommandRequest(BaseModel):
    command: str = Field(min_length=1, max_length=4000)
    resume_id: int | None = None
    job_description: str | None = Field(default=None, max_length=8000)
    history: list[CopilotChatTurn] = Field(default_factory=list)


class PrepBriefOut(BaseModel):
    id: int
    brief_type: str
    title: str
    job_role: str
    resume_id: int | None = None
    summary: str
    content_markdown: str
    brief_data: dict[str, Any] = Field(default_factory=dict)
    created_at: UtcDatetime

    model_config = {"from_attributes": True}


class CopilotActionCard(BaseModel):
    tool: str
    title: str
    detail: str
    href: str | None = None
    meta: dict[str, Any] = Field(default_factory=dict)


class CopilotCommandResponse(BaseModel):
    reply: str
    actions_executed: list[str] = Field(default_factory=list)
    action_cards: list[CopilotActionCard] = Field(default_factory=list)
    briefs_created: list[PrepBriefOut] = Field(default_factory=list)
    launched_session_id: int | None = None
    rag_sources: list[str] = Field(default_factory=list)
