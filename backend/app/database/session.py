"""SQLAlchemy session management for SQLite/PostgreSQL."""
from __future__ import annotations

from collections.abc import Generator

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    """Declarative base for ORM models."""


def _build_engine():
    settings = get_settings()
    connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
    return create_engine(settings.database_url, connect_args=connect_args, future=True)


engine = _build_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def init_db() -> None:
    """Create all database tables if they do not exist and apply lightweight column upgrades."""
    from app.models import entities  # noqa: F401

    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    if "interview_questions" in tables:
        cols = {col["name"] for col in inspector.get_columns("interview_questions")}
        if "is_bookmarked" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE interview_questions ADD COLUMN is_bookmarked BOOLEAN NOT NULL DEFAULT 0"))
    if "interview_sessions" in tables:
        cols = {col["name"] for col in inspector.get_columns("interview_sessions")}
        if "focus_topic" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE interview_sessions ADD COLUMN focus_topic VARCHAR(255)"))
    if "evaluations" in tables:
        cols = {col["name"] for col in inspector.get_columns("evaluations")}
        if "rag_sources" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE evaluations ADD COLUMN rag_sources JSON NOT NULL DEFAULT '[]'"))


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
