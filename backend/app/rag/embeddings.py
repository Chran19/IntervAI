"""Lightweight local embedding generator using FastEmbed (ONNX)."""
from __future__ import annotations

from functools import lru_cache
import numpy as np

from app.core.config import get_settings


class Embedder:
    """Normalized float32 embedding wrapper backed by FastEmbed."""

    def __init__(self, model_name: str) -> None:
        from fastembed import TextEmbedding

        self.model_name = model_name
        self._model = TextEmbedding(model_name=model_name)

    def embed_texts(self, texts: list[str]) -> np.ndarray:
        if not texts:
            return np.zeros((0, 0), dtype="float32")
        vectors = np.array(list(self._model.embed(texts)), dtype="float32")
        norms = np.linalg.norm(vectors, axis=1, keepdims=True)
        norms = np.where(norms == 0, 1.0, norms)
        return (vectors / norms).astype("float32")

    def embed_query(self, query: str) -> np.ndarray:
        return self.embed_texts([query])


@lru_cache(maxsize=1)
def get_embedder() -> Embedder:
    settings = get_settings()
    return Embedder(model_name=settings.embedding_model)
