"""Action Copilot REST API endpoints for natural-language multi-tool interview preparation."""
from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.entities import User
from app.schemas.copilot import CopilotCommandRequest, CopilotCommandResponse, PrepBriefOut
from app.services.copilot_service import (
    delete_user_brief,
    execute_copilot_command,
    list_user_briefs,
)

router = APIRouter(prefix="/copilot", tags=["copilot"])


@router.post("/command", response_model=CopilotCommandResponse)
def run_copilot_command(
    payload: CopilotCommandRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CopilotCommandResponse:
    return execute_copilot_command(db=db, user=current_user, payload=payload)


@router.get("/briefs", response_model=list[PrepBriefOut])
def get_prep_briefs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[PrepBriefOut]:
    return list_user_briefs(db=db, user=current_user)


@router.delete("/briefs/{brief_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_prep_brief(
    brief_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    delete_user_brief(db=db, user=current_user, brief_id=brief_id)
