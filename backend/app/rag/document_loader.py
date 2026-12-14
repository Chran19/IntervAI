"""Load reference knowledge base documents with metadata."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path


@dataclass(slots=True)
class LoadedDocument:
    title: str
    category: str
    topic: str
    source: str
    file_path: str
    content: str


def _parse_header_metadata(raw_text: str, file_path: Path) -> tuple[dict[str, str], str]:
    """Parse optional 'Key: Value' metadata header block separated by '---'."""
    lines = raw_text.splitlines()
    meta: dict[str, str] = {}
    body_start = 0

    if lines and lines[0].strip() == "---":
        for idx in range(1, len(lines)):
            line = lines[idx].strip()
            if line == "---":
                body_start = idx + 1
                break
            if ":" in line:
                key, value = line.split(":", 1)
                meta[key.strip().lower()] = value.strip()

    body = "\n".join(lines[body_start:]).strip() if body_start else raw_text.strip()
    meta.setdefault("title", file_path.stem.replace("_", " ").title())
    meta.setdefault("category", file_path.parent.name if file_path.parent.name != "knowledge_base" else "general")
    meta.setdefault("topic", file_path.stem.lower())
    meta.setdefault("source", file_path.name)
    return meta, body


def load_knowledge_documents(kb_dir: Path) -> list[LoadedDocument]:
    """Load all .md and .txt knowledge documents recursively from kb_dir."""
    if not kb_dir.exists():
        return []

    documents: list[LoadedDocument] = []
    for path in sorted(kb_dir.rglob("*")):
        if not path.is_file() or path.suffix.lower() not in {".md", ".txt"}:
            continue
        raw_text = path.read_text(encoding="utf-8", errors="ignore").strip()
        if not raw_text:
            continue
        meta, body = _parse_header_metadata(raw_text, path)
        if not body:
            continue
        documents.append(
            LoadedDocument(
                title=meta["title"],
                category=meta["category"].lower(),
                topic=meta["topic"].lower(),
                source=meta["source"],
                file_path=str(path),
                content=body,
            )
        )
    return documents
