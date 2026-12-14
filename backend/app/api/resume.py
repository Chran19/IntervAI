"""Resume upload, retrieval, profile correction, and deletion endpoints."""
from __future__ import annotations

import json
from fastapi import APIRouter, Depends, File, UploadFile, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.entities import Resume, User
from app.schemas.resume import (
    ResumeDetailOut,
    ResumeProfile,
    ResumeSummaryOut,
    ResumeUpdateRequest,
    ResumeUploadResponse,
)
from app.services.resume_service import get_user_resume_or_404, validate_and_process_resume_upload

router = APIRouter(prefix="/resume", tags=["resume"])


@router.post("/upload", response_model=ResumeUploadResponse, status_code=status.HTTP_201_CREATED)
def upload_resume(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeUploadResponse:
    resume, is_duplicate = validate_and_process_resume_upload(db, current_user, file)
    return ResumeUploadResponse(
        resume=ResumeDetailOut(
            id=resume.id,
            file_name=resume.file_name,
            file_hash=resume.file_hash,
            version=resume.version,
            created_at=resume.created_at,
            extracted_text=resume.extracted_text,
            parsed_profile=ResumeProfile.model_validate(resume.parsed_profile),
        ),
        is_duplicate=is_duplicate,
    )


@router.get("/list", response_model=list[ResumeSummaryOut])
def list_resumes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ResumeSummaryOut]:
    rows = (
        db.query(Resume)
        .filter(Resume.user_id == current_user.id, Resume.is_deleted.is_(False))
        .order_by(Resume.created_at.desc())
        .all()
    )
    return [
        ResumeSummaryOut(
            id=r.id,
            file_name=r.file_name,
            file_hash=r.file_hash,
            version=r.version,
            created_at=r.created_at,
            parsed_profile=ResumeProfile.model_validate(r.parsed_profile),
        )
        for r in rows
    ]


@router.get("/{resume_id}", response_model=ResumeDetailOut)
def get_resume(
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeDetailOut:
    resume = get_user_resume_or_404(db, current_user.id, resume_id)
    return ResumeDetailOut(
        id=resume.id,
        file_name=resume.file_name,
        file_hash=resume.file_hash,
        version=resume.version,
        created_at=resume.created_at,
        extracted_text=resume.extracted_text,
        parsed_profile=ResumeProfile.model_validate(resume.parsed_profile),
    )


@router.put("/{resume_id}", response_model=ResumeDetailOut)
def update_resume_profile(
    resume_id: int,
    payload: ResumeUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeDetailOut:
    resume = get_user_resume_or_404(db, current_user.id, resume_id)
    resume.parsed_profile = json.loads(payload.parsed_profile.model_dump_json())
    db.commit()
    db.refresh(resume)
    return ResumeDetailOut(
        id=resume.id,
        file_name=resume.file_name,
        file_hash=resume.file_hash,
        version=resume.version,
        created_at=resume.created_at,
        extracted_text=resume.extracted_text,
        parsed_profile=ResumeProfile.model_validate(resume.parsed_profile),
    )


@router.delete("/{resume_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_resume(
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    resume = get_user_resume_or_404(db, current_user.id, resume_id)
    resume.is_deleted = True
    db.commit()
