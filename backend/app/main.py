"""IntervAI FastAPI application entrypoint."""
from __future__ import annotations

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import auth, copilot, interview, jobs, knowledge, resume
from app.core.config import get_settings
from app.database.session import init_db
from app.rag.retriever import get_retriever


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    settings.ensure_storage_dirs()
    init_db()
    # Load existing FAISS index if present; avoids re-embedding on every restart
    retriever = get_retriever()
    if retriever.index_path.exists() and retriever.meta_path.exists():
        retriever.load_or_build(force_rebuild=False)
    yield


settings = get_settings()
app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)

origins = [origin.strip() for origin in settings.frontend_origin.split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix=settings.api_prefix)
app.include_router(resume.router, prefix=settings.api_prefix)
app.include_router(interview.router, prefix=settings.api_prefix)
app.include_router(knowledge.router, prefix=settings.api_prefix)
app.include_router(jobs.router, prefix=settings.api_prefix)
app.include_router(copilot.router, prefix=settings.api_prefix)


@app.get(f"{settings.api_prefix}/health", tags=["health"])
def health() -> dict:
    retriever = get_retriever()
    return {
        "status": "ok",
        "service": "intervai-api",
        "rag_chunks_loaded": retriever.chunk_count,
    }
