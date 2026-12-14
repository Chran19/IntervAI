"""Application configuration loaded from environment variables."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central settings for IntervAI backend."""

    app_name: str = "IntervAI API"
    api_prefix: str = "/api/v1"

    # Groq LLM
    groq_api_key: str = ""
    groq_base_url: str = "https://api.groq.com/openai/v1"
    groq_fast_model: str = "openai/gpt-oss-20b"
    groq_reasoning_model: str = "openai/gpt-oss-120b"
    groq_whisper_model: str = "whisper-large-v3-turbo"

    # Security
    jwt_secret: str = "dev-local-only-intervai-secret-change-in-env-32bytes"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 720

    # Persistence
    database_url: str = "sqlite:///./storage/intervai.db"
    storage_dir: Path = Path("./storage")
    max_resume_size_mb: int = 5

    # RAG
    embedding_model: str = "BAAI/bge-small-en-v1.5"
    rag_top_k: int = 4
    rag_similarity_threshold: float = 0.32

    # CORS
    frontend_origin: str = "http://localhost:3000"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def resumes_dir(self) -> Path:
        return self.storage_dir / "resumes"

    @property
    def kb_dir(self) -> Path:
        return self.storage_dir / "knowledge_base"

    @property
    def faiss_dir(self) -> Path:
        return self.storage_dir / "faiss_index"

    @property
    def max_resume_bytes(self) -> int:
        return self.max_resume_size_mb * 1024 * 1024

    def ensure_storage_dirs(self) -> None:
        self.storage_dir.mkdir(parents=True, exist_ok=True)
        self.resumes_dir.mkdir(parents=True, exist_ok=True)
        self.kb_dir.mkdir(parents=True, exist_ok=True)
        self.faiss_dir.mkdir(parents=True, exist_ok=True)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    settings = Settings()
    settings.ensure_storage_dirs()
    return settings
