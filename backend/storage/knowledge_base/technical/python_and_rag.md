---
title: Python, Data Structures & RAG Engineering Rubric
category: technical
topic: python-dsa-rag
source: intervai-kb
---

## Python & FastAPI Fundamentals
- Memory & execution: GIL implications for CPU-bound vs I/O-bound tasks; `async/await` event loop vs blocking synchronous calls; generators and context managers.
- FastAPI: Pydantic v2 validation, dependency injection (`Depends`), proper HTTP exception handling, and background tasks vs worker queues.

## Retrieval-Augmented Generation (RAG) Evaluation Rubric
- Key pipeline stages: Document loading, chunking strategy (chunk size & overlap trade-offs), embedding generation, vector indexing (FAISS flat vs IVF/HNSW), metadata filtering, and prompt grounding.
- Quality & reliability: Similarity thresholds, handling empty retrieval gracefully (fallback), avoiding context overflow, and preventing hallucinated citations.
