"""PDF extraction, SHA-256 deduplication, structured Groq parsing, and persistence."""
from __future__ import annotations

import hashlib
import io
import json
import re
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.llm.llm_client import LLMServiceError, get_llm_client
from app.models.entities import Resume, User
from app.schemas.resume import ResumeProfile

RESUME_EXTRACTION_SYSTEM_PROMPT = (
    "You are an exact, conservative resume parser. "
    "Extract ONLY facts explicitly stated in the resume text. "
    "NEVER invent, infer, or fabricate missing details. "
    "Pay special attention to capturing ALL items under Achievements, Awards, Honors, Accomplishments, "
    "Hackathons, Competitions, and Publications into the achievements array. "
    "Use null for missing scalar fields and [] for missing arrays. "
    "Return valid JSON only."
)

RESUME_SCHEMA_INSTRUCTION = """
Return a single JSON object matching these exact top-level keys:
{
  "personal_info": {"full_name": string|null, "location": string|null, "summary": string|null},
  "contact_info": {"email": string|null, "phone": string|null, "linkedin": string|null, "github": string|null, "portfolio": string|null},
  "education": [{"degree": string|null, "institution": string|null, "field_of_study": string|null, "start_year": string|null, "end_year": string|null, "grade": string|null}],
  "school_education": [{"level": string|null, "school_name": string|null, "board": string|null, "year": string|null, "score": string|null}],
  "technical_skills": [string],
  "programming_languages": [string],
  "frameworks_technologies": [string],
  "projects": [{"name": string, "technologies": [string], "description": string|null, "highlights": [string]}],
  "professional_experience": [{"role": string, "company": string|null, "duration": string|null, "highlights": [string]}],
  "internships": [{"role": string, "organization": string|null, "duration": string|null, "highlights": [string]}],
  "certifications": [string],
  "achievements": [string]
}
Classify 10th/12th/secondary schooling under school_education and college/university degrees under education.
Separate internships from full-time professional_experience.
Include any awards, honors, hackathon wins, coding contest ranks, scholarships, or accomplishments in achievements.
"""


def extract_pdf_text(pdf_bytes: bytes) -> str:
    """Extract text from PDF bytes using pypdf, falling back to PyMuPDF if available."""
    extracted_parts: list[str] = []
    try:
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(pdf_bytes))
        for page in reader.pages:
            text = (page.extract_text() or "").strip()
            if text:
                extracted_parts.append(text)
    except Exception:
        extracted_parts = []

    if not extracted_parts:
        try:
            import fitz  # PyMuPDF optional fallback

            doc = fitz.open(stream=pdf_bytes, filetype="pdf")
            for page in doc:
                text = (page.get_text("text") or "").strip()
                if text:
                    extracted_parts.append(text)
        except Exception:
            pass

    if not extracted_parts:
        try:
            from pdf2image import convert_from_bytes  # optional OCR fallback
            import pytesseract

            for img in convert_from_bytes(pdf_bytes):
                ocr_text = (pytesseract.image_to_string(img) or "").strip()
                if ocr_text:
                    extracted_parts.append(ocr_text)
        except Exception:
            pass

    return "\n\n".join(extracted_parts).strip()


_ACHIEVEMENTS_HEADING_RE = re.compile(
    r"^(?:achievements|awards|honors|honours|accomplishments|awards\s*&\s*achievements|honors\s*&\s*awards)\s*:?$",
    re.IGNORECASE,
)
_NEXT_SECTION_RE = re.compile(
    r"^(?:education|experience|professional experience|internships?|projects?|skills|technical skills|"
    r"certifications?|publications?|languages?|summary|objective|declaration|references|extracurricular)\s*:?$",
    re.IGNORECASE,
)


def _extract_achievements_fallback(raw_text: str) -> list[str]:
    """Capture explicit achievement bullets when an Achievements/Awards section exists in raw text."""
    lines = [line.strip() for line in raw_text.splitlines()]
    capturing = False
    collected: list[str] = []

    for line in lines:
        if not line:
            continue
        cleaned_heading = re.sub(r"[^a-zA-Z0-9\s&]", "", line).strip()
        if _ACHIEVEMENTS_HEADING_RE.match(cleaned_heading):
            capturing = True
            continue
        if capturing:
            if _NEXT_SECTION_RE.match(cleaned_heading) or (line.isupper() and 2 <= len(line.split()) <= 4):
                break
            item = re.sub(r"^[•\-\*\u2022\d.)]+\s*", "", line).strip()
            if len(item) >= 4:
                collected.append(item)
            if len(collected) >= 12:
                break

    return collected


def _parse_resume_with_llm(raw_text: str) -> ResumeProfile:
    client = get_llm_client()
    truncated = raw_text[:16000]
    prompt = f"{RESUME_SCHEMA_INSTRUCTION}\n\nResume text:\n{truncated}"
    try:
        raw_json = client.chat_json(
            system_prompt=RESUME_EXTRACTION_SYSTEM_PROMPT,
            user_prompt=prompt,
            tier="fast",
            temperature=0.0,
            max_tokens=2200,
        )
        profile = ResumeProfile.model_validate(raw_json)
        if not profile.achievements:
            fallback_achievements = _extract_achievements_fallback(raw_text)
            if fallback_achievements:
                profile.achievements = fallback_achievements
        return profile
    except LLMServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Resume parsing LLM error: {exc}",
        ) from exc
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"LLM output failed ResumeProfile schema validation: {exc}",
        ) from exc


def validate_and_process_resume_upload(
    db: Session,
    user: User,
    upload: UploadFile,
) -> tuple[Resume, bool]:
    """Validate uploaded PDF, deduplicate by (user_id, sha256), parse, and persist."""
    settings = get_settings()
    filename = Path(upload.filename or "resume.pdf").name
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF resume uploads (.pdf) are supported.",
        )

    pdf_bytes = upload.file.read()
    if not pdf_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(pdf_bytes) > settings.max_resume_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Resume exceeds maximum size of {settings.max_resume_size_mb} MB.",
        )
    if not pdf_bytes.startswith(b"%PDF"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid PDF file header.",
        )

    file_hash = hashlib.sha256(pdf_bytes).hexdigest()

    # Duplicate check scoped strictly to the current user account
    existing = (
        db.query(Resume)
        .filter(
            Resume.user_id == user.id,
            Resume.file_hash == file_hash,
            Resume.is_deleted.is_(False),
        )
        .first()
    )
    if existing:
        return existing, True

    extracted_text = extract_pdf_text(pdf_bytes)
    if len(extracted_text.strip()) < 30:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Could not extract readable text from this PDF. Scanned/image-only PDFs require OCR.",
        )

    parsed_profile = _parse_resume_with_llm(extracted_text)

    user_dir = settings.resumes_dir / str(user.id)
    user_dir.mkdir(parents=True, exist_ok=True)
    stored_path = user_dir / f"{uuid.uuid4().hex}.pdf"
    stored_path.write_bytes(pdf_bytes)

    latest_version = (
        db.query(Resume.version)
        .filter(Resume.user_id == user.id)
        .order_by(Resume.version.desc())
        .first()
    )
    next_version = (latest_version[0] + 1) if latest_version else 1

    resume = Resume(
        user_id=user.id,
        file_name=filename,
        file_path=str(stored_path),
        file_hash=file_hash,
        extracted_text=extracted_text,
        parsed_profile=json.loads(parsed_profile.model_dump_json()),
        version=next_version,
        is_deleted=False,
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)
    return resume, False


def get_user_resume_or_404(db: Session, user_id: int, resume_id: int) -> Resume:
    """Fetch an active resume belonging to user_id or raise 404."""
    resume = (
        db.query(Resume)
        .filter(
            Resume.id == resume_id,
            Resume.user_id == user_id,
            Resume.is_deleted.is_(False),
        )
        .first()
    )
    if not resume:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
    return resume
