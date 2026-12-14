"""Text chunker with overlap and preserved document metadata."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.rag.document_loader import LoadedDocument


@dataclass(slots=True)
class DocumentChunkData:
    text: str
    metadata: dict[str, Any]


def chunk_text(text: str, chunk_size: int = 1100, overlap: int = 180) -> list[str]:
    """Split text into overlapping chunks along paragraph/sentence boundaries."""
    cleaned = "\n".join(line.rstrip() for line in text.splitlines()).strip()
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]

    chunks: list[str] = []
    start = 0
    while start < len(cleaned):
        end = min(len(cleaned), start + chunk_size)
        if end < len(cleaned):
            split_at = cleaned.rfind("\n\n", start, end)
            if split_at <= start + chunk_size // 3:
                split_at = cleaned.rfind(". ", start, end)
            if split_at > start + chunk_size // 3:
                end = split_at + 1

        chunk = cleaned[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end >= len(cleaned):
            break
        start = max(end - overlap, start + 1)
    return chunks


def chunk_documents(
    documents: list[LoadedDocument],
    chunk_size: int = 1100,
    overlap: int = 180,
) -> list[DocumentChunkData]:
    """Chunk loaded documents while attaching title/category/topic/source metadata."""
    results: list[DocumentChunkData] = []
    for doc in documents:
        parts = chunk_text(doc.content, chunk_size=chunk_size, overlap=overlap)
        for idx, part in enumerate(parts):
            results.append(
                DocumentChunkData(
                    text=part,
                    metadata={
                        "title": doc.title,
                        "category": doc.category,
                        "topic": doc.topic,
                        "source": doc.source,
                        "file_path": doc.file_path,
                        "chunk_index": idx,
                    },
                )
            )
    return results
