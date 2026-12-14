"""Canonical structured resume extraction schemas."""
from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, Field


class PersonalInfo(BaseModel):
    full_name: str | None = None
    location: str | None = None
    summary: str | None = None


class ContactInfo(BaseModel):
    email: str | None = None
    phone: str | None = None
    linkedin: str | None = None
    github: str | None = None
    portfolio: str | None = None


class EducationEntry(BaseModel):
    degree: str | None = None
    institution: str | None = None
    field_of_study: str | None = None
    start_year: str | None = None
    end_year: str | None = None
    grade: str | None = None


class SchoolEducationEntry(BaseModel):
    level: str | None = None
    school_name: str | None = None
    board: str | None = None
    year: str | None = None
    score: str | None = None


class ProjectEntry(BaseModel):
    name: str
    technologies: list[str] = Field(default_factory=list)
    description: str | None = None
    highlights: list[str] = Field(default_factory=list)


class ExperienceEntry(BaseModel):
    role: str
    company: str | None = None
    duration: str | None = None
    highlights: list[str] = Field(default_factory=list)


class InternshipEntry(BaseModel):
    role: str
    organization: str | None = None
    duration: str | None = None
    highlights: list[str] = Field(default_factory=list)


class ResumeProfile(BaseModel):
    """Canonical structured candidate profile extracted from a PDF resume."""

    personal_info: PersonalInfo = Field(default_factory=PersonalInfo)
    contact_info: ContactInfo = Field(default_factory=ContactInfo)
    education: list[EducationEntry] = Field(default_factory=list)
    school_education: list[SchoolEducationEntry] = Field(default_factory=list)
    technical_skills: list[str] = Field(default_factory=list)
    programming_languages: list[str] = Field(default_factory=list)
    frameworks_technologies: list[str] = Field(default_factory=list)
    projects: list[ProjectEntry] = Field(default_factory=list)
    professional_experience: list[ExperienceEntry] = Field(default_factory=list)
    internships: list[InternshipEntry] = Field(default_factory=list)
    certifications: list[str] = Field(default_factory=list)
    achievements: list[str] = Field(default_factory=list)


class ResumeSummaryOut(BaseModel):
    id: int
    file_name: str
    file_hash: str
    version: int
    created_at: datetime
    parsed_profile: ResumeProfile

    model_config = {"from_attributes": True}


class ResumeDetailOut(ResumeSummaryOut):
    extracted_text: str


class ResumeUploadResponse(BaseModel):
    resume: ResumeDetailOut
    is_duplicate: bool = False


class ResumeUpdateRequest(BaseModel):
    parsed_profile: ResumeProfile
