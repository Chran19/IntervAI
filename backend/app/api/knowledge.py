"""Knowledge base listing, document upload, and FAISS index rebuild endpoints."""
from __future__ import annotations

from pathlib import Path
import re

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.entities import KnowledgeDocument, User
from app.rag.retriever import get_retriever, sync_kb_to_db

router = APIRouter(prefix="/knowledge", tags=["knowledge"])


class KnowledgeDocOut(BaseModel):
    id: int
    title: str
    category: str
    topic: str
    source: str
    chunk_count: int


class KnowledgeDocDetailOut(KnowledgeDocOut):
    chunks: list[str]


@router.get("/list", response_model=list[KnowledgeDocOut])
def list_knowledge_docs(
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[KnowledgeDocOut]:
    docs = db.query(KnowledgeDocument).order_by(KnowledgeDocument.category, KnowledgeDocument.title).all()
    if not docs:
        retriever = get_retriever()
        if retriever.records:
            sync_kb_to_db(db, retriever.records)
            docs = db.query(KnowledgeDocument).order_by(KnowledgeDocument.category, KnowledgeDocument.title).all()
    return [
        KnowledgeDocOut(
            id=d.id,
            title=d.title,
            category=d.category,
            topic=d.topic,
            source=d.source,
            chunk_count=len(d.chunks),
        )
        for d in docs
    ]


@router.get("/{doc_id}", response_model=KnowledgeDocDetailOut)
def get_knowledge_doc(
    doc_id: int,
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> KnowledgeDocDetailOut:
    doc = db.query(KnowledgeDocument).filter(KnowledgeDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Knowledge document not found.")
    return KnowledgeDocDetailOut(
        id=doc.id,
        title=doc.title,
        category=doc.category,
        topic=doc.topic,
        source=doc.source,
        chunk_count=len(doc.chunks),
        chunks=[c.chunk_text for c in doc.chunks],
    )


@router.post("/upload", status_code=status.HTTP_201_CREATED)
def upload_knowledge_doc(
    file: UploadFile = File(...),
    category: str = Form("technical"),
    topic: str = Form("custom"),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    settings = get_settings()
    filename = Path(file.filename or "guide.md").name
    if Path(filename).suffix.lower() not in {".md", ".txt"}:
        raise HTTPException(status_code=400, detail="Only .md and .txt knowledge files are supported.")

    raw = file.file.read()
    if not raw or len(raw) > 2 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Knowledge file must be non-empty and under 2 MB.")

    safe_cat = re.sub(r"[^a-z0-9_-]", "", category.lower()) or "technical"
    safe_topic = re.sub(r"[^a-z0-9_-]", "-", topic.lower()).strip("-") or "custom"
    target_dir = settings.kb_dir / safe_cat
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = target_dir / filename

    text = raw.decode("utf-8", errors="ignore").strip()
    if not text.startswith("---"):
        title = Path(filename).stem.replace("_", " ").title()
        text = f"---\ntitle: {title}\ncategory: {safe_cat}\ntopic: {safe_topic}\nsource: user-upload\n---\n\n{text}\n"
    target_path.write_text(text, encoding="utf-8")

    retriever = get_retriever()
    chunk_count = retriever.load_or_build(force_rebuild=True)
    sync_kb_to_db(db, retriever.records)
    return {"status": "indexed", "file": filename, "total_chunks": chunk_count}


@router.post("/rebuild")
def rebuild_knowledge_index(
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    retriever = get_retriever()
    chunk_count = retriever.load_or_build(force_rebuild=True)
    sync_kb_to_db(db, retriever.records)
    return {"status": "rebuilt", "total_chunks": chunk_count}


@router.delete("/{doc_id}")
def delete_knowledge_doc(
    doc_id: int,
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    doc = db.query(KnowledgeDocument).filter(KnowledgeDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Knowledge document not found.")
    if doc.source != "user-upload":
        raise HTTPException(
            status_code=400,
            detail="Built-in starter guides cannot be deleted; only uploaded guides can be removed.",
        )

    settings = get_settings()
    kb_root = settings.kb_dir.resolve()
    target_path = Path(doc.file_path).resolve()
    if kb_root in target_path.parents and target_path.exists():
        target_path.unlink()

    retriever = get_retriever()
    chunk_count = retriever.load_or_build(force_rebuild=True)
    sync_kb_to_db(db, retriever.records)
    return {"status": "deleted", "id": doc_id, "total_chunks": chunk_count}
