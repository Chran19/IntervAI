"""Live job listings endpoint for one-click interview practice."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.core.security import get_current_user
from app.models.entities import User
from app.services.jobs_service import fetch_live_jobs

router = APIRouter(prefix="/jobs", tags=["jobs"])


class LiveJobOut(BaseModel):
    title: str
    company: str
    location: str
    url: str
    source: str
    description_snippet: str = ""


@router.get("/live", response_model=list[LiveJobOut])
def live_jobs(
    role: str = "Backend Developer",
    location: str = "india",
    limit: int = 8,
    _current_user: User = Depends(get_current_user),
) -> list[LiveJobOut]:
    rows = fetch_live_jobs(role=role, location=location, limit=limit)
    return [LiveJobOut(**row) for row in rows]
