"""CLI script to build or rebuild the persistent FAISS knowledge index."""
from __future__ import annotations

from app.rag.retriever import get_retriever


def main() -> None:
    retriever = get_retriever()
    count = retriever.load_or_build(force_rebuild=True)
    print(f"Indexed {count} knowledge chunks into {retriever.index_path}")


if __name__ == "__main__":
    main()
