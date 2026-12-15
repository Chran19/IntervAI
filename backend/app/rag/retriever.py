"""Persistent FAISS vector index and metadata-filtered retriever."""
from __future__ import annotations

from dataclasses import dataclass
import json
from pathlib import Path
from typing import Any

import faiss

from app.core.config import get_settings
from app.rag.chunker import chunk_documents, chunk_text
from app.rag.document_loader import load_knowledge_documents
from app.rag.embeddings import get_embedder


@dataclass(slots=True)
class RetrievedChunk:
    text: str
    score: float
    metadata: dict[str, Any]


class KnowledgeRetriever:
    """Manages a persistent FAISS IndexFlatIP + JSON chunk metadata store."""

    def __init__(self, index_dir: Path | None = None, kb_dir: Path | None = None) -> None:
        settings = get_settings()
        self.index_dir = index_dir or settings.faiss_dir
        self.kb_dir = kb_dir or settings.kb_dir
        self.index_path = self.index_dir / "index.faiss"
        self.meta_path = self.index_dir / "chunks_metadata.json"
        self.index: faiss.Index | None = None
        self.records: list[dict[str, Any]] = []

    @property
    def chunk_count(self) -> int:
        return len(self.records)

    def load_or_build(self, force_rebuild: bool = False) -> int:
        """Load persisted FAISS index from disk, or build from kb_dir if missing."""
        if not force_rebuild and self.index_path.exists() and self.meta_path.exists():
            self.index = faiss.read_index(str(self.index_path))
            self.records = json.loads(self.meta_path.read_text(encoding="utf-8"))
            return len(self.records)

        documents = load_knowledge_documents(self.kb_dir)
        chunks = chunk_documents(documents)
        if not chunks:
            self.index = None
            self.records = []
            if self.index_path.exists():
                self.index_path.unlink()
            if self.meta_path.exists():
                self.meta_path.unlink()
            return 0

        embedder = get_embedder()
        vectors = embedder.embed_texts([c.text for c in chunks])
        dim = vectors.shape[1]
        index = faiss.IndexFlatIP(dim)
        index.add(vectors)

        self.index_dir.mkdir(parents=True, exist_ok=True)
        faiss.write_index(index, str(self.index_path))
        self.records = [
            {"id": idx, "text": chunk.text, "metadata": chunk.metadata}
            for idx, chunk in enumerate(chunks)
        ]
        self.meta_path.write_text(json.dumps(self.records, indent=2), encoding="utf-8")
        self.index = index
        return len(self.records)

    def retrieve(
        self,
        query: str,
        *,
        top_k: int | None = None,
        category: str | None = None,
        topic: str | None = None,
        threshold: float | None = None,
    ) -> list[RetrievedChunk]:
        """Search FAISS for relevant chunks with optional metadata filtering."""
        settings = get_settings()
        k = top_k or settings.rag_top_k
        min_score = settings.rag_similarity_threshold if threshold is None else threshold

        if self.index is None or not self.records:
            self.load_or_build()
        if self.index is None or not self.records or not query.strip():
            return []

        embedder = get_embedder()
        q_vec = embedder.embed_query(query)
        search_k = min(len(self.records), max(k * 4, 12))
        scores, indices = self.index.search(q_vec, search_k)

        matches: list[RetrievedChunk] = []
        cat_filter = category.strip().lower() if category else None
        topic_filter = topic.strip().lower() if topic else None

        for score, idx in zip(scores[0], indices[0]):
            if idx < 0 or idx >= len(self.records):
                continue
            if float(score) < min_score:
                continue
            rec = self.records[idx]
            meta = rec.get("metadata", {})
            if cat_filter and meta.get("category", "").lower() != cat_filter:
                continue
            if topic_filter and topic_filter not in meta.get("topic", "").lower():
                continue
            matches.append(
                RetrievedChunk(
                    text=rec["text"],
                    score=float(score),
                    metadata=meta,
                )
            )
            if len(matches) >= k:
                break

        # If strict category filter returned nothing, relax filter once before falling back
        if not matches and (cat_filter or topic_filter):
            return self.retrieve(query, top_k=k, category=None, topic=None, threshold=min_score)

        return matches

    def retrieve_resume_jd_chunks(
        self,
        query: str,
        resume_text: str | None = None,
        job_description: str | None = None,
        top_k: int = 2,
    ) -> list[RetrievedChunk]:
        """Retrieve relevant snippets directly from the candidate's resume text and JD."""
        sources: list[tuple[str, str]] = []
        if resume_text:
            for chunk in chunk_text(resume_text, chunk_size=650, overlap=100):
                sources.append(("Candidate Resume", chunk))
        if job_description:
            for chunk in chunk_text(job_description, chunk_size=650, overlap=100):
                sources.append(("Target Job Description", chunk))
        if not sources or not query.strip():
            return []

        q_tokens = {w for w in query.lower().split() if len(w) > 2}
        scored: list[RetrievedChunk] = []
        for label, text in sources:
            t_tokens = {w.strip(".,:;()[]{}") for w in text.lower().split() if len(w) > 2}
            if not t_tokens:
                continue
            overlap = len(q_tokens & t_tokens) / max(len(q_tokens), 1)
            if overlap > 0:
                scored.append(
                    RetrievedChunk(
                        text=text,
                        score=float(overlap),
                        metadata={"title": label, "topic": "session-context", "category": "candidate"},
                    )
                )
        scored.sort(key=lambda c: c.score, reverse=True)
        return scored[:top_k]


_retriever_instance: KnowledgeRetriever | None = None


def get_retriever() -> KnowledgeRetriever:
    global _retriever_instance
    if _retriever_instance is None:
        _retriever_instance = KnowledgeRetriever()
    return _retriever_instance


def sync_kb_to_db(db, records: list[dict[str, Any]]) -> None:
    """Sync FAISS chunk records into KnowledgeDocument and DocumentChunk SQL tables."""
    from app.models.entities import DocumentChunk, KnowledgeDocument

    db.query(DocumentChunk).delete()
    db.query(KnowledgeDocument).delete()
    db.flush()

    doc_map: dict[str, KnowledgeDocument] = {}
    for rec in records:
        meta = rec.get("metadata", {})
        file_path = str(meta.get("file_path") or meta.get("title") or "unknown")
        if file_path not in doc_map:
            doc = KnowledgeDocument(
                title=str(meta.get("title") or "Untitled"),
                category=str(meta.get("category") or "general"),
                topic=str(meta.get("topic") or "general"),
                source=str(meta.get("source") or "intervai-kb"),
                file_path=file_path,
            )
            db.add(doc)
            db.flush()
            doc_map[file_path] = doc

        db.add(
            DocumentChunk(
                document_id=doc_map[file_path].id,
                faiss_vector_id=int(rec["id"]),
                chunk_text=rec["text"],
                chunk_metadata=meta,
            )
        )
    db.commit()
